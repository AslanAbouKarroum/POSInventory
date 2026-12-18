import { Router } from 'express';
import {
  asyncHandler,
  escapeLikePattern,
  getSupabase,
  normalizeSlug,
  serializeStore,
} from '../supabase.js';

const router = Router();

function serializePublicItem(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    pricePerItem: row.price_per_item,
    pricePerBox: row.price_per_box,
    category: row.category,
    imageUrl: row.image_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.get(
  '/catalog/:slug',
  asyncHandler(async (req, res) => {
    const slug = normalizeSlug(req.params.slug || '');
    if (!slug) {
      return res.status(404).json({ error: 'Store not found.' });
    }

    const supabase = getSupabase();
    const { data: candidates, error: storeError } = await supabase
      .from('stores')
      .select('*')
      .ilike('slug', escapeLikePattern(slug));

    if (storeError) {
      throw new Error(`Failed to load store: ${storeError.message}`);
    }

    const store = (candidates || []).find((s) => s.slug.toLowerCase() === slug);
    if (!store || store.is_active === false) {
      return res.status(404).json({ error: 'Store catalog not found or unavailable.' });
    }

    const { data: itemRows, error: itemsError } = await supabase
      .from('items')
      .select(
        'id, name, description, price_per_item, price_per_box, category, image_url, created_at, updated_at'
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

export default router;
