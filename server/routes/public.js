import { Router } from 'express';
import { asyncHandler, getSupabase } from '../supabase.js';

const router = Router();

function serializeSettings(row) {
  return {
    storeName: row.store_name || 'Our Catalog',
    storeNameAr: row.store_name_ar || 'كتالوج المنتجات',
    storeSubtitle: row.store_subtitle || '',
    storeSubtitleAr: row.store_subtitle_ar || '',
    currencySymbol: row.currency_symbol || '$',
    currencyPosition: row.currency_position === 'after' ? 'after' : 'before',
    whatsappNumber: row.whatsapp_number || '',
    phoneNumber: row.phone_number || '',
    defaultLanguage: row.default_language === 'ar' ? 'ar' : 'en',
  };
}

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
  '/catalog',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabase();

    const [settingsResult, itemsResult] = await Promise.all([
      supabase.from('store_settings').select('*').eq('id', 1).maybeSingle(),
      supabase
        .from('items')
        .select(
          'id, name, description, price_per_item, price_per_box, category, image_url, created_at, updated_at'
        )
        .eq('is_visible', true)
        .order('id', { ascending: false }),
    ]);

    if (settingsResult.error) {
      throw new Error(`Failed to load store settings: ${settingsResult.error.message}`);
    }
    if (itemsResult.error) {
      throw new Error(`Failed to load catalog items: ${itemsResult.error.message}`);
    }

    const items = itemsResult.data || [];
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
      settings: serializeSettings(settingsResult.data || {}),
      categories,
      items: items.map(serializePublicItem),
    });
  })
);

export default router;
