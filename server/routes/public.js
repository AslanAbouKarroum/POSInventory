import { Router } from 'express';
import {
  asyncHandler,
  escapeLikePattern,
  getSupabase,
  normalizeSlug,
  serializeStore,
} from '../supabase.js';

const router = Router();

// Basic anti-spam rate limit for public order submissions (20 per 10 min per IP)
const orderAttempts = new Map();
const ORDER_WINDOW_MS = 10 * 60 * 1000;
const ORDER_MAX_ATTEMPTS = 20;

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

    const customerName =
      typeof req.body?.customerName === 'string'
        ? req.body.customerName.trim().slice(0, 120)
        : '';
    const customerPhone =
      typeof req.body?.customerPhone === 'string'
        ? req.body.customerPhone.trim().slice(0, 40)
        : '';
    const customerNote =
      typeof req.body?.customerNote === 'string'
        ? req.body.customerNote.trim().slice(0, 500)
        : '';
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerName) {
      return res.status(400).json({ error: 'Please enter your name to submit the order.' });
    }
    if (rawItems.length === 0 || rawItems.length > 100) {
      return res
        .status(400)
        .json({ error: 'Please select at least 1 item (maximum 100 items per order).' });
    }

    const requestedMap = new Map();
    for (const entry of rawItems) {
      const itemId = Number(entry?.itemId);
      const boxQty = Math.max(0, Math.min(99999, Math.floor(Number(entry?.boxQty) || 0)));
      const itemQty = Math.max(
        0,
        Math.min(99999, Math.floor(Number(entry?.itemQty) || 0))
      );

      if (!Number.isInteger(itemId) || itemId <= 0) continue;
      if (boxQty === 0 && itemQty === 0) continue;

      requestedMap.set(itemId, { boxQty, itemQty });
    }

    if (requestedMap.size === 0) {
      return res.status(400).json({
        error: 'Please enter a quantity (boxes or pieces) for at least one selected item.',
      });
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
      return res.status(400).json({ error: 'None of the selected items are available.' });
    }

    const { data: createdOrder, error: insertErr } = await supabase
      .from('orders')
      .insert({
        store_id: store.id,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_note: customerNote,
        items: orderLines,
        status: 'new',
      })
      .select('id, customer_name, customer_phone, customer_note, items, status, created_at')
      .single();

    if (insertErr) {
      throw new Error(`Failed to save order: ${insertErr.message}`);
    }

    res.status(201).json({
      order: {
        id: createdOrder.id,
        customerName: createdOrder.customer_name,
        customerPhone: createdOrder.customer_phone,
        customerNote: createdOrder.customer_note,
        items: createdOrder.items,
        status: createdOrder.status,
        createdAt: createdOrder.created_at,
      },
    });
  })
);

export default router;
