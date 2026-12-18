import { Router } from 'express';
import {
  asyncHandler,
  escapeLikePattern,
  getSupabase,
  hashPassword,
  normalizeSlug,
  serializeStore,
  validateSlug,
} from '../supabase.js';
import { deleteAllSessionsForAdmin, requireSuperAdmin } from '../auth.js';
import { removeManyFromSupabaseStorage } from '../upload.js';

const router = Router();
router.use(requireSuperAdmin);

function cleanString(value, maxLength = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

router.get(
  '/stores',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabase();

    const [storesRes, ownersRes, itemsRes] = await Promise.all([
      supabase.from('stores').select('*').order('id', { ascending: false }),
      supabase
        .from('admins')
        .select('id, username, store_id, created_at')
        .eq('role', 'store_owner')
        .order('id', { ascending: true }),
      supabase.from('items').select('store_id, is_visible'),
    ]);

    if (storesRes.error) {
      throw new Error(`Failed to load stores: ${storesRes.error.message}`);
    }
    if (ownersRes.error) {
      throw new Error(`Failed to load store owners: ${ownersRes.error.message}`);
    }
    if (itemsRes.error) {
      throw new Error(`Failed to load item counts: ${itemsRes.error.message}`);
    }

    const ownerByStore = new Map();
    for (const owner of ownersRes.data || []) {
      if (owner.store_id && !ownerByStore.has(owner.store_id)) {
        ownerByStore.set(owner.store_id, {
          id: owner.id,
          username: owner.username,
        });
      }
    }

    const countsByStore = new Map();
    let totalItemsAll = 0;
    for (const item of itemsRes.data || []) {
      totalItemsAll += 1;
      const current = countsByStore.get(item.store_id) || { total: 0, visible: 0 };
      current.total += 1;
      if (item.is_visible) current.visible += 1;
      countsByStore.set(item.store_id, current);
    }

    const stores = (storesRes.data || []).map((row) => {
      const counts = countsByStore.get(row.id) || { total: 0, visible: 0 };
      return {
        ...serializeStore(row),
        owner: ownerByStore.get(row.id) || null,
        itemCount: counts.total,
        visibleItemCount: counts.visible,
      };
    });

    const activeStores = stores.filter((s) => s.isActive).length;

    res.json({
      stats: {
        totalStores: stores.length,
        activeStores,
        inactiveStores: stores.length - activeStores,
        totalItems: totalItemsAll,
      },
      stores,
    });
  })
);

router.post(
  '/stores',
  asyncHandler(async (req, res) => {
    const storeName = cleanString(req.body?.storeName, 120);
    const storeNameAr = cleanString(req.body?.storeNameAr, 120) || storeName || 'كتالوج المنتجات';
    const rawSlug = cleanString(req.body?.slug, 80) || storeName;
    const slug = normalizeSlug(rawSlug);
    const ownerUsername = cleanString(req.body?.ownerUsername, 50);
    const ownerPassword =
      typeof req.body?.ownerPassword === 'string' ? req.body.ownerPassword : '';
    const currencySymbol = cleanString(req.body?.currencySymbol, 16) || '$';
    const currencyPosition = req.body?.currencyPosition === 'after' ? 'after' : 'before';
    const whatsappNumber = cleanString(req.body?.whatsappNumber, 32);
    const phoneNumber = cleanString(req.body?.phoneNumber, 32);
    const defaultLanguage = req.body?.defaultLanguage === 'ar' ? 'ar' : 'en';

    if (!storeName) {
      return res.status(400).json({ error: 'Store name is required.' });
    }

    const slugError = validateSlug(slug);
    if (slugError) {
      return res.status(400).json({ error: slugError });
    }

    if (ownerUsername.length < 3 || ownerUsername.length > 50) {
      return res
        .status(400)
        .json({ error: 'Owner account name must be between 3 and 50 characters.' });
    }

    if (ownerPassword.length < 6) {
      return res
        .status(400)
        .json({ error: 'Owner password must be at least 6 characters.' });
    }

    const supabase = getSupabase();

    // Check slug conflict
    const { data: existingSlugs, error: slugCheckErr } = await supabase
      .from('stores')
      .select('id, slug')
      .ilike('slug', escapeLikePattern(slug));

    if (slugCheckErr) {
      throw new Error(`Failed to verify store slug: ${slugCheckErr.message}`);
    }
    if ((existingSlugs || []).some((s) => s.slug.toLowerCase() === slug)) {
      return res
        .status(409)
        .json({ error: `Store link "/s/${slug}" is already taken. Choose another slug.` });
    }

    // Check username conflict
    const { data: existingUsers, error: userCheckErr } = await supabase
      .from('admins')
      .select('id, username')
      .ilike('username', escapeLikePattern(ownerUsername));

    if (userCheckErr) {
      throw new Error(`Failed to verify owner account name: ${userCheckErr.message}`);
    }
    if (
      (existingUsers || []).some(
        (u) => u.username.toLowerCase() === ownerUsername.toLowerCase()
      )
    ) {
      return res.status(409).json({
        error: `Account name "${ownerUsername}" is already in use.`,
      });
    }

    // Insert store
    const { data: createdStore, error: createStoreErr } = await supabase
      .from('stores')
      .insert({
        slug,
        store_name: storeName,
        store_name_ar: storeNameAr,
        currency_symbol: currencySymbol,
        currency_position: currencyPosition,
        whatsapp_number: whatsappNumber,
        phone_number: phoneNumber,
        default_language: defaultLanguage,
        is_active: true,
      })
      .select()
      .single();

    if (createStoreErr) {
      throw new Error(`Failed to create store: ${createStoreErr.message}`);
    }

    // Insert store owner account; rollback store if this fails
    const { data: createdOwner, error: createOwnerErr } = await supabase
      .from('admins')
      .insert({
        username: ownerUsername,
        password_hash: hashPassword(ownerPassword),
        role: 'store_owner',
        store_id: createdStore.id,
        must_change_password: false,
      })
      .select('id, username')
      .single();

    if (createOwnerErr) {
      await supabase.from('stores').delete().eq('id', createdStore.id);
      throw new Error(`Failed to create owner account: ${createOwnerErr.message}`);
    }

    res.status(201).json({
      store: {
        ...serializeStore(createdStore),
        owner: {
          id: createdOwner.id,
          username: createdOwner.username,
        },
        itemCount: 0,
        visibleItemCount: 0,
      },
    });
  })
);

router.put(
  '/stores/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid store ID.' });
    }

    const supabase = getSupabase();
    const { data: existingStore, error: storeFetchErr } = await supabase
      .from('stores')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (storeFetchErr) {
      throw new Error(`Failed to load store: ${storeFetchErr.message}`);
    }
    if (!existingStore) {
      return res.status(404).json({ error: 'Store not found.' });
    }

    const storeName = cleanString(req.body?.storeName, 120) || existingStore.store_name;
    const storeNameAr =
      cleanString(req.body?.storeNameAr, 120) || existingStore.store_name_ar;
    const slug = normalizeSlug(cleanString(req.body?.slug, 80) || existingStore.slug);
    const currencySymbol =
      cleanString(req.body?.currencySymbol, 16) || existingStore.currency_symbol;
    const currencyPosition =
      req.body?.currencyPosition === 'after' ? 'after' : 'before';
    const whatsappNumber =
      req.body?.whatsappNumber !== undefined
        ? cleanString(req.body.whatsappNumber, 32)
        : existingStore.whatsapp_number;
    const phoneNumber =
      req.body?.phoneNumber !== undefined
        ? cleanString(req.body.phoneNumber, 32)
        : existingStore.phone_number;
    const defaultLanguage = req.body?.defaultLanguage === 'ar' ? 'ar' : 'en';
    const isActive =
      typeof req.body?.isActive === 'boolean'
        ? req.body.isActive
        : existingStore.is_active;

    const slugError = validateSlug(slug);
    if (slugError) {
      return res.status(400).json({ error: slugError });
    }

    // Check slug uniqueness against other stores
    const { data: slugConflicts, error: slugConflictErr } = await supabase
      .from('stores')
      .select('id, slug')
      .ilike('slug', escapeLikePattern(slug))
      .neq('id', id);

    if (slugConflictErr) {
      throw new Error(`Failed to check slug uniqueness: ${slugConflictErr.message}`);
    }
    if ((slugConflicts || []).some((s) => s.slug.toLowerCase() === slug)) {
      return res
        .status(409)
        .json({ error: `Store link "/s/${slug}" is already used by another store.` });
    }

    // Optional owner update / password reset / owner creation (for migrated store without owner)
    const ownerUsername = cleanString(req.body?.ownerUsername, 50);
    const ownerPassword =
      typeof req.body?.ownerPassword === 'string' ? req.body.ownerPassword : '';

    if (ownerUsername && (ownerUsername.length < 3 || ownerUsername.length > 50)) {
      return res
        .status(400)
        .json({ error: 'Owner account name must be between 3 and 50 characters.' });
    }
    if (ownerPassword && ownerPassword.length < 6) {
      return res
        .status(400)
        .json({ error: 'New owner password must be at least 6 characters.' });
    }

    const { data: existingOwners, error: ownerFetchErr } = await supabase
      .from('admins')
      .select('id, username')
      .eq('store_id', id)
      .eq('role', 'store_owner')
      .order('id', { ascending: true });

    if (ownerFetchErr) {
      throw new Error(`Failed to load store owner: ${ownerFetchErr.message}`);
    }

    let currentOwner = existingOwners?.[0] || null;

    if (ownerUsername) {
      const conflictQuery = supabase
        .from('admins')
        .select('id, username')
        .ilike('username', escapeLikePattern(ownerUsername));
      if (currentOwner) {
        conflictQuery.neq('id', currentOwner.id);
      }
      const { data: userConflicts, error: userConflictErr } = await conflictQuery;
      if (userConflictErr) {
        throw new Error(`Failed to check account name: ${userConflictErr.message}`);
      }
      if (
        (userConflicts || []).some(
          (u) => u.username.toLowerCase() === ownerUsername.toLowerCase()
        )
      ) {
        return res
          .status(409)
          .json({ error: `Account name "${ownerUsername}" is already in use.` });
      }
    }

    // Update store row
    const { data: updatedStore, error: updateStoreErr } = await supabase
      .from('stores')
      .update({
        slug,
        store_name: storeName,
        store_name_ar: storeNameAr,
        currency_symbol: currencySymbol,
        currency_position: currencyPosition,
        whatsapp_number: whatsappNumber,
        phone_number: phoneNumber,
        default_language: defaultLanguage,
        is_active: isActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateStoreErr) {
      throw new Error(`Failed to update store: ${updateStoreErr.message}`);
    }

    // Update or create owner account
    if (currentOwner) {
      const ownerPatch = {};
      if (ownerUsername && ownerUsername !== currentOwner.username) {
        ownerPatch.username = ownerUsername;
      }
      if (ownerPassword) {
        ownerPatch.password_hash = hashPassword(ownerPassword);
        ownerPatch.must_change_password = false;
      }
      if (Object.keys(ownerPatch).length > 0) {
        ownerPatch.updated_at = new Date().toISOString();
        const { data: updatedOwner, error: updateOwnerErr } = await supabase
          .from('admins')
          .update(ownerPatch)
          .eq('id', currentOwner.id)
          .select('id, username')
          .single();

        if (updateOwnerErr) {
          throw new Error(`Failed to update store owner: ${updateOwnerErr.message}`);
        }
        currentOwner = updatedOwner;
      }

      if (ownerPassword || !isActive) {
        await deleteAllSessionsForAdmin(currentOwner.id);
      }
    } else if (ownerUsername || ownerPassword) {
      if (!ownerUsername || !ownerPassword) {
        return res.status(400).json({
          error: 'Provide both owner account name and password to assign an owner.',
        });
      }
      const { data: createdOwner, error: createOwnerErr } = await supabase
        .from('admins')
        .insert({
          username: ownerUsername,
          password_hash: hashPassword(ownerPassword),
          role: 'store_owner',
          store_id: id,
          must_change_password: false,
        })
        .select('id, username')
        .single();

      if (createOwnerErr) {
        throw new Error(`Failed to create store owner: ${createOwnerErr.message}`);
      }
      currentOwner = createdOwner;
    }

    const { data: storeItems } = await supabase
      .from('items')
      .select('is_visible')
      .eq('store_id', id);

    const itemCount = storeItems?.length || 0;
    const visibleItemCount = (storeItems || []).filter((it) => it.is_visible).length;

    res.json({
      store: {
        ...serializeStore(updatedStore),
        owner: currentOwner
          ? { id: currentOwner.id, username: currentOwner.username }
          : null,
        itemCount,
        visibleItemCount,
      },
    });
  })
);

router.patch(
  '/stores/:id/status',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid store ID.' });
    }

    const supabase = getSupabase();
    const { data: existing, error: fetchErr } = await supabase
      .from('stores')
      .select('id, is_active')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr) {
      throw new Error(`Failed to load store: ${fetchErr.message}`);
    }
    if (!existing) {
      return res.status(404).json({ error: 'Store not found.' });
    }

    const nextActive =
      typeof req.body?.isActive === 'boolean' ? req.body.isActive : !existing.is_active;

    const { data: updated, error: updateErr } = await supabase
      .from('stores')
      .update({
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (updateErr) {
      throw new Error(`Failed to update store status: ${updateErr.message}`);
    }

    // Revoke active owner sessions immediately on suspension
    if (!nextActive) {
      const { data: owners } = await supabase
        .from('admins')
        .select('id')
        .eq('store_id', id);

      for (const owner of owners || []) {
        await deleteAllSessionsForAdmin(owner.id);
      }
    }

    res.json({ store: serializeStore(updated) });
  })
);

router.delete(
  '/stores/:id',
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid store ID.' });
    }

    const supabase = getSupabase();
    const { data: existing, error: fetchErr } = await supabase
      .from('stores')
      .select('id')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr) {
      throw new Error(`Failed to load store: ${fetchErr.message}`);
    }
    if (!existing) {
      return res.status(404).json({ error: 'Store not found.' });
    }

    // Gather all storage image paths before cascade delete
    const { data: itemImages } = await supabase
      .from('items')
      .select('image_path')
      .eq('store_id', id)
      .not('image_path', 'is', null);

    const pathsToDelete = (itemImages || []).map((row) => row.image_path);

    const { error: deleteErr } = await supabase.from('stores').delete().eq('id', id);
    if (deleteErr) {
      throw new Error(`Failed to delete store: ${deleteErr.message}`);
    }

    if (pathsToDelete.length > 0) {
      await removeManyFromSupabaseStorage(pathsToDelete);
    }

    res.json({ ok: true });
  })
);

export default router;
