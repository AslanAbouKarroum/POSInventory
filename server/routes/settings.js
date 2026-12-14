import { Router } from 'express';
import { asyncHandler, getSupabase } from '../supabase.js';
import { requireAdmin } from '../auth.js';

const router = Router();
router.use(requireAdmin);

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

function cleanString(value, maxLength = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('store_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load settings: ${error.message}`);
    }

    res.json({ settings: serializeSettings(data || {}) });
  })
);

router.put(
  '/',
  asyncHandler(async (req, res) => {
    const storeName = cleanString(req.body?.storeName, 120) || 'Our Catalog';
    const storeNameAr = cleanString(req.body?.storeNameAr, 120) || 'كتالوج المنتجات';
    const storeSubtitle = cleanString(req.body?.storeSubtitle, 240);
    const storeSubtitleAr = cleanString(req.body?.storeSubtitleAr, 240);
    const currencySymbol = cleanString(req.body?.currencySymbol, 16) || '$';
    const currencyPosition = req.body?.currencyPosition === 'after' ? 'after' : 'before';
    const whatsappNumber = cleanString(req.body?.whatsappNumber, 32);
    const phoneNumber = cleanString(req.body?.phoneNumber, 32);
    const defaultLanguage = req.body?.defaultLanguage === 'ar' ? 'ar' : 'en';

    const supabase = getSupabase();
    const { data: updated, error } = await supabase
      .from('store_settings')
      .upsert(
        {
          id: 1,
          store_name: storeName,
          store_name_ar: storeNameAr,
          store_subtitle: storeSubtitle,
          store_subtitle_ar: storeSubtitleAr,
          currency_symbol: currencySymbol,
          currency_position: currencyPosition,
          whatsapp_number: whatsappNumber,
          phone_number: phoneNumber,
          default_language: defaultLanguage,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update settings: ${error.message}`);
    }

    res.json({ settings: serializeSettings(updated) });
  })
);

export default router;
