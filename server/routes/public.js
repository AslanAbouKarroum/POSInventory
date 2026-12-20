import { Router } from 'express';
import crypto from 'node:crypto';
import {
  asyncHandler,
  escapeLikePattern,
  getSupabase,
  normalizeSlug,
  serializeStore,
} from '../supabase.js';

const router = Router();

// Basic anti-spam rate limit for public order submissions/edits (30 per 10 min per IP)
const orderAttempts = new Map();
const ORDER_WINDOW_MS = 10 * 60 * 1000;
const ORDER_MAX_ATTEMPTS = 30;

function checkOrderRateLimit(ip) {
  const now = Date.now();
  const entry = orderAttempts.get(ip);
  if (!entry || now - entry.windowStart > ORDER_WINDOW_MS) {
    orderAttempts.set(ip, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= ORDER_MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function hashEditToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

function verifyEditToken(rawToken, storedHash) {
  if (!rawToken || !storedHash || typeof rawToken !== 'string') return false;
  const candidate = Buffer.from(hashEditToken(rawToken), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  if (candidate.length !== stored.length) return false;
  return crypto.timingSafeEqual(candidate, stored);
}

function serializePublicItem(row) {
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
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializePublicOrder(row) {
  return {
    id: row.id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone || '',
    customerNote: row.customer_note || '',
    items: Array.isArray(row.items) ? row.items : [],
    status: row.status === 'completed' ? 'completed' : 'new',
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

async function findActiveStoreBySlug(rawSlug) {
  const slug = normalizeSlug(rawSlug || '');
  if (!slug) return null;

  const supabase = getSupabase();
  const { data: candidates, error } = await supabase
    .from('stores')
    .select('*')
    .ilike('slug', escapeLikePattern(slug));

  if (error) {
    throw new Error(`Failed to load store: ${error.message}`);
  }

  const store = (candidates || []).find((s) => s.slug.toLowerCase() === slug);
  if (!store || store.is_active === false) return null;
  return store;
}

async function parseAndBuildOrderLines(store, body) {
  const customerName =
    typeof body?.customerName === 'string'
      ? body.customerName.trim().slice(0, 120)
      : '';
  const customerPhone =
    typeof body?.customerPhone === 'string'
      ? body.customerPhone.trim().slice(0, 40)
      : '';
  const customerNote =
    typeof body?.customerNote === 'string'
      ? body.customerNote.trim().slice(0, 500)
      : '';
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  if (!customerName) {
    return { error: 'Please enter your name to submit the order.', status: 400 };
  }
  if (rawItems.length === 0 || rawItems.length > 100) {
    return {
      error: 'Please select at least 1 item (maximum 100 items per order).',
      status: 400,
    };
  }

  const requestedMap = new Map();
  for (const entry of rawItems) {
    const itemId = Number(entry?.itemId);
    const boxQty = Math.max(0, Math.min(99999, Math.floor(Number(entry?.boxQty) || 0)));
    const itemQty = Math.max(0, Math.min(99999, Math.floor(Number(entry?.itemQty) || 0)));

    if (!Number.isInteger(itemId) || itemId <= 0) continue;
    if (boxQty === 0 && itemQty === 0) continue;

    requestedMap.set(itemId, { boxQty, itemQty });
  }

  if (requestedMap.size === 0) {
    return {
      error: 'Please enter a quantity (boxes or pieces) for at least one selected item.',
      status: 400,
    };
  }

  const supabase = getSupabase();
  const { data: dbItems, error: itemsErr } = await supabase
    .from('items')
    .select(
      'id, name, capacity, currency, item_currency, box_currency, price_per_box, price_per_item'
    )
    .eq('store_id', store.id)
    .eq('is_visible', true)
    .in('id', Array.from(requestedMap.keys()));

  if (itemsErr) {
    throw new Error(`Failed to verify ordered items: ${itemsErr.message}`);
  }

  const itemById = new Map((dbItems || []).map((row) => [row.id, row]));
  const orderLines = [];

  for (const [itemId, qtys] of requestedMap.entries()) {
    const dbItem = itemById.get(itemId);
    if (!dbItem) continue;
    const defaultCurrency = dbItem.currency || store.currency_symbol || '$';
    orderLines.push({
      itemId: dbItem.id,
      name: dbItem.name || null,
      capacity: dbItem.capacity || null,
      currency: defaultCurrency,
      itemCurrency: dbItem.item_currency || defaultCurrency,
      boxCurrency: dbItem.box_currency || defaultCurrency,
      pricePerBox: dbItem.price_per_box,
      pricePerItem: dbItem.price_per_item,
      boxQty: qtys.boxQty,
      itemQty: qtys.itemQty,
    });
  }

  if (orderLines.length === 0) {
    return { error: 'None of the selected items are available.', status: 400 };
  }

  return {
    customerName,
    customerPhone,
    customerNote,
    orderLines,
  };
}

router.get(
  '/catalog/:slug',
  asyncHandler(async (req, res) => {
    const store = await findActiveStoreBySlug(req.params.slug);
    if (!store) {
      return res.status(404).json({ error: 'Store catalog not found or unavailable.' });
    }

    const supabase = getSupabase();
    const { data: itemRows, error: itemsError } = await supabase
      .from('items')
      .select(
        'id, name, description, price_per_item, price_per_box, currency, item_currency, box_currency, capacity, category, image_url, created_at, updated_at'
      )
      .eq('store_id', store.id)
      .eq('is_visible', true)
      .order('id', { ascending: false });

    if (itemsError) {
      throw new Error(`Failed to load catalog items: ${itemsError.message}`);
    }

    const items = itemRows || [];
    const categorySet = new Set();
    for (const item of items) {
      if (item.category && item.category.trim()) {
        categorySet.add(item.category.trim());
      }
    }
    const categories = Array.from(categorySet).sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: 'base' })
    );

    res.json({
      settings: serializeStore(store),
      categories,
      items: items.map(serializePublicItem),
    });
  })
);

router.post(
  '/catalog/:slug/orders',
  asyncHandler(async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkOrderRateLimit(ip)) {
      return res
        .status(429)
        .json({ error: 'Too many order submissions. Please wait a few minutes.' });
    }

    const store = await findActiveStoreBySlug(req.params.slug);
    if (!store) {
      return res.status(404).json({ error: 'Store catalog not found or unavailable.' });
    }
    if (store.enable_orders === false) {
      return res
        .status(403)
        .json({ error: 'Online ordering is currently disabled for this store.' });
    }

    const parsed = await parseAndBuildOrderLines(store, req.body);
    if (parsed.error) {
      return res.status(parsed.status).json({ error: parsed.error });
    }

    const editToken = crypto.randomBytes(24).toString('hex');
    const supabase = getSupabase();
    const { data: createdOrder, error: insertErr } = await supabase
      .from('orders')
      .insert({
        store_id: store.id,
        customer_name: parsed.customerName,
        customer_phone: parsed.customerPhone,
        customer_note: parsed.customerNote,
        items: parsed.orderLines,
        status: 'new',
        edit_token_hash: hashEditToken(editToken),
      })
      .select(
        'id, customer_name, customer_phone, customer_note, items, status, created_at, updated_at'
      )
      .single();

    if (insertErr) {
      throw new Error(`Failed to save order: ${insertErr.message}`);
    }

    res.status(201).json({
      order: serializePublicOrder(createdOrder),
      editToken,
    });
  })
);

router.put(
  '/catalog/:slug/orders/:orderId',
  asyncHandler(async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkOrderRateLimit(ip)) {
      return res
        .status(429)
        .json({ error: 'Too many order updates. Please wait a few minutes.' });
    }

    const orderId = Number(req.params.orderId);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const store = await findActiveStoreBySlug(req.params.slug);
    if (!store) {
      return res.status(404).json({ error: 'Store catalog not found or unavailable.' });
    }
    if (store.enable_orders === false) {
      return res
        .status(403)
        .json({ error: 'Online ordering is currently disabled for this store.' });
    }

    const editToken = typeof req.body?.editToken === 'string' ? req.body.editToken : '';
    if (!editToken) {
      return res.status(403).json({ error: 'Missing order edit authorization.' });
    }

    const supabase = getSupabase();
    const { data: existingOrder, error: fetchErr } = await supabase
      .from('orders')
      .select('id, status, edit_token_hash')
      .eq('id', orderId)
      .eq('store_id', store.id)
      .maybeSingle();

    if (fetchErr) {
      throw new Error(`Failed to load order: ${fetchErr.message}`);
    }
    if (!existingOrder) {
      return res.status(404).json({
        error: 'This order is no longer on the store system. You can submit it as a new order.',
      });
    }
    if (!verifyEditToken(editToken, existingOrder.edit_token_hash)) {
      return res
        .status(403)
        .json({ error: 'You do not have permission to edit this order.' });
    }
    if (existingOrder.status === 'completed') {
      return res.status(409).json({
        error:
          'This order has already been completed by the store and cannot be edited. You can submit your changes as a new order instead.',
      });
    }

    const parsed = await parseAndBuildOrderLines(store, req.body);
    if (parsed.error) {
      return res.status(parsed.status).json({ error: parsed.error });
    }

    const { data: updatedOrder, error: updateErr } = await supabase
      .from('orders')
      .update({
        customer_name: parsed.customerName,
        customer_phone: parsed.customerPhone,
        customer_note: parsed.customerNote,
        items: parsed.orderLines,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId)
      .eq('store_id', store.id)
      .select(
        'id, customer_name, customer_phone, customer_note, items, status, created_at, updated_at'
      )
      .single();

    if (updateErr) {
      throw new Error(`Failed to update order: ${updateErr.message}`);
    }

    res.json({
      order: serializePublicOrder(updatedOrder),
    });
  })
);

export default router;
