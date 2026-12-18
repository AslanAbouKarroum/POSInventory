import { Router } from 'express';
import { asyncHandler, getSupabase, rememberStoreCategory } from '../supabase.js';
import { requireStoreOwner } from '../auth.js';
import {
  removeFromSupabaseStorage,
  uploadImage,
  uploadToSupabaseStorage,
} from '../upload.js';

const router = Router();
router.use(requireStoreOwner);

function normalizeOptionalText(value, maxLength = 2000) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function parseOptionalPrice(value, fieldLabel) {
  if (value === undefined || value === null) return { ok: true, value: null };
  const raw = String(value).trim();
  if (raw === '') return { ok: true, value: null };
  const normalized = raw.replace(',', '.');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) {
    return { ok: false, error: `${fieldLabel} must be a valid non-negative number.` };
  }
  return { ok: true, value: Math.round(num * 100) / 100 };
}

function parseVisible(value, fallback = true) {
  if (value === undefined || value === null || value === '') return fallback;
  if (value === true || value === 'true' || value === '1' || value === 1) return true;
  if (value === false || value === 'false' || value === '0' || value === 0) return false;
  return fallback;
}

function serializeAdminItem(row) {
  const fallbackCurrency = row.currency || null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    pricePerItem: row.price_per_item,
    pricePerBox: row.price_per_box,
    currency: fallbackCurrency,
    itemCurrency: row.item_currency || fallbackCurrency,
    boxCurrency: row.box_currency || fallbackCurrency,
    capacity: row.capacity || null,
    category: row.category,
    imageUrl: row.image_url,
    isVisible: Boolean(row.is_visible),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function handleUpload(req, res, next) {
  uploadImage.single('image')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Image must be smaller than 4 MB.' });
    }
    return res.status(400).json({ error: err.message || 'Image upload failed.' });
  });
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const supabase = getSupabase();

    const [itemsResult, storeResult] = await Promise.all([
      supabase
        .from('items')
        .select(
          'id, name, description, price_per_item, price_per_box, currency, item_currency, box_currency, capacity, category, image_url, is_visible, created_at, updated_at'
        )
        .eq('store_id', storeId)
        .order('id', { ascending: false }),
      supabase
        .from('stores')
        .select('saved_categories')
        .eq('id', storeId)
        .maybeSingle(),
    ]);

    if (itemsResult.error) {
      throw new Error(`Failed to fetch items: ${itemsResult.error.message}`);
    }

    const rows = itemsResult.data || [];
    const savedList = Array.isArray(storeResult.data?.saved_categories)
      ? storeResult.data.saved_categories
      : [];

    const categoryMap = new Map();
    for (const cat of savedList) {
      if (typeof cat === 'string' && cat.trim()) {
        categoryMap.set(cat.trim().toLowerCase(), cat.trim());
      }
    }
    for (const row of rows) {
      if (row.category && row.category.trim()) {
        const key = row.category.trim().toLowerCase();
        if (!categoryMap.has(key)) {
          categoryMap.set(key, row.category.trim());
        }
      }
    }

    const categories = Array.from(categoryMap.values()).sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );

    res.json({
      items: rows.map(serializeAdminItem),
      categories,
    });
  })
);

router.post(
  '/',
  handleUpload,
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const name = normalizeOptionalText(req.body?.name, 160);
    const description = normalizeOptionalText(req.body?.description, 2000);
    const category = normalizeOptionalText(req.body?.category, 80);
    const capacity = normalizeOptionalText(req.body?.capacity, 80);
    const legacyCurrency = normalizeOptionalText(req.body?.currency, 16);
    const itemCurrency =
      normalizeOptionalText(req.body?.itemCurrency, 16) || legacyCurrency;
    const boxCurrency =
      normalizeOptionalText(req.body?.boxCurrency, 16) || legacyCurrency;
    const currency = legacyCurrency || itemCurrency || boxCurrency;
    const isVisible = parseVisible(req.body?.isVisible, true);

    const itemPriceRes = parseOptionalPrice(req.body?.pricePerItem, 'Price per item');
    if (!itemPriceRes.ok) {
      return res.status(400).json({ error: itemPriceRes.error });
    }

    const boxPriceRes = parseOptionalPrice(req.body?.pricePerBox, 'Price per box');
    if (!boxPriceRes.ok) {
      return res.status(400).json({ error: boxPriceRes.error });
    }

    const hasAnyContent = Boolean(
      name ||
        description ||
        capacity ||
        req.file ||
        itemPriceRes.value !== null ||
        boxPriceRes.value !== null
    );

    if (!hasAnyContent) {
      return res.status(400).json({
        error: 'Please fill at least one field (name, picture, capacity, price, or description).',
      });
    }

    let uploaded = null;
    if (req.file) {
      uploaded = await uploadToSupabaseStorage(req.file, storeId);
    }

    const supabase = getSupabase();
    const { data: created, error } = await supabase
      .from('items')
      .insert({
        store_id: storeId,
        name,
        description,
        price_per_item: itemPriceRes.value,
        price_per_box: boxPriceRes.value,
        currency,
        item_currency: itemCurrency,
        box_currency: boxCurrency,
        capacity,
        category,
        image_url: uploaded?.imageUrl ?? null,
        image_path: uploaded?.imagePath ?? null,
        is_visible: isVisible,
      })
      .select()
      .single();

    if (error) {
      if (uploaded?.imagePath) {
        await removeFromSupabaseStorage(uploaded.imagePath);
      }
      throw new Error(`Failed to create item: ${error.message}`);
    }

    if (category) {
      await rememberStoreCategory(storeId, category);
    }

    res.status(201).json({ item: serializeAdminItem(created) });
  })
);

router.put(
  '/:id',
  handleUpload,
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const supabase = getSupabase();
    const { data: existing, error: fetchError } = await supabase
      .from('items')
      .select('*')
      .eq('id', id)
      .eq('store_id', storeId)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Failed to load item: ${fetchError.message}`);
    }
    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const name = normalizeOptionalText(req.body?.name, 160);
    const description = normalizeOptionalText(req.body?.description, 2000);
    const category = normalizeOptionalText(req.body?.category, 80);
    const capacity = normalizeOptionalText(req.body?.capacity, 80);
    const legacyCurrency = normalizeOptionalText(req.body?.currency, 16);
    const itemCurrency =
      normalizeOptionalText(req.body?.itemCurrency, 16) || legacyCurrency;
    const boxCurrency =
      normalizeOptionalText(req.body?.boxCurrency, 16) || legacyCurrency;
    const currency = legacyCurrency || itemCurrency || boxCurrency;
    const isVisible = parseVisible(req.body?.isVisible, Boolean(existing.is_visible));
    const removeImage =
      req.body?.removeImage === 'true' || req.body?.removeImage === true;

    const itemPriceRes = parseOptionalPrice(req.body?.pricePerItem, 'Price per item');
    if (!itemPriceRes.ok) {
      return res.status(400).json({ error: itemPriceRes.error });
    }

    const boxPriceRes = parseOptionalPrice(req.body?.pricePerBox, 'Price per box');
    if (!boxPriceRes.ok) {
      return res.status(400).json({ error: boxPriceRes.error });
    }

    const willHaveImage = Boolean(req.file || (!removeImage && existing.image_url));
    const hasAnyContent = Boolean(
      name ||
        description ||
        capacity ||
        willHaveImage ||
        itemPriceRes.value !== null ||
        boxPriceRes.value !== null
    );

    if (!hasAnyContent) {
      return res.status(400).json({
        error: 'Item cannot be completely empty. Keep at least one field.',
      });
    }

    let uploaded = null;
    if (req.file) {
      uploaded = await uploadToSupabaseStorage(req.file, storeId);
    }

    let nextImageUrl = existing.image_url;
    let nextImagePath = existing.image_path;
    if (uploaded) {
      nextImageUrl = uploaded.imageUrl;
      nextImagePath = uploaded.imagePath;
    } else if (removeImage) {
      nextImageUrl = null;
      nextImagePath = null;
    }

    const { data: updated, error: updateError } = await supabase
      .from('items')
      .update({
        name,
        description,
        price_per_item: itemPriceRes.value,
        price_per_box: boxPriceRes.value,
        currency,
        item_currency: itemCurrency,
        box_currency: boxCurrency,
        capacity,
        category,
        image_url: nextImageUrl,
        image_path: nextImagePath,
        is_visible: isVisible,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('store_id', storeId)
      .select()
      .single();

    if (updateError) {
      if (uploaded?.imagePath) {
        await removeFromSupabaseStorage(uploaded.imagePath);
      }
      throw new Error(`Failed to update item: ${updateError.message}`);
    }

    if (existing.image_path && existing.image_path !== nextImagePath) {
      await removeFromSupabaseStorage(existing.image_path);
    }

    if (category) {
      await rememberStoreCategory(storeId, category);
    }

    res.json({ item: serializeAdminItem(updated) });
  })
);

router.patch(
  '/:id/visibility',
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const supabase = getSupabase();
    const { data: existing, error: fetchError } = await supabase
      .from('items')
      .select('id, is_visible')
      .eq('id', id)
      .eq('store_id', storeId)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Failed to load item: ${fetchError.message}`);
    }
    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const nextVisible =
      req.body?.isVisible !== undefined
        ? parseVisible(req.body.isVisible, Boolean(existing.is_visible))
        : !existing.is_visible;

    const { data: updated, error: updateError } = await supabase
      .from('items')
      .update({
        is_visible: nextVisible,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('store_id', storeId)
      .select()
      .single();

    if (updateError) {
      throw new Error(`Failed to toggle visibility: ${updateError.message}`);
    }

    res.json({ item: serializeAdminItem(updated) });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const storeId = req.admin.storeId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid item ID.' });
    }

    const supabase = getSupabase();
    const { data: existing, error: fetchError } = await supabase
      .from('items')
      .select('id, image_path')
      .eq('id', id)
      .eq('store_id', storeId)
      .maybeSingle();

    if (fetchError) {
      throw new Error(`Failed to load item: ${fetchError.message}`);
    }
    if (!existing) {
      return res.status(404).json({ error: 'Item not found.' });
    }

    const { error: deleteError } = await supabase
      .from('items')
      .delete()
      .eq('id', id)
      .eq('store_id', storeId);

    if (deleteError) {
      throw new Error(`Failed to delete item: ${deleteError.message}`);
    }

    if (existing.image_path) {
      await removeFromSupabaseStorage(existing.image_path);
    }

    res.json({ ok: true });
  })
);

export default router;
