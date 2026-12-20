import { Router } from 'express';
import {
  asyncHandler,
  getSupabase,
  normalizeExchangeRates,
  serializeStore,
} from '../supabase.js';
import { requireStoreOwner } from '../auth.js';

const router = Router();
router.use(requireStoreOwner);

function cleanString(value, maxLength = 200) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('stores')
      .select('*')
      .eq('id', req.admin.storeId)
      .maybeSingle();

    if (error) {
      throw new Error(`Failed to load store settings: ${error.message}`);
    }
    if (!data) {
      return res.status(404).json({ error: 'Store not found.' });
    }

    res.json({ settings: serializeStore(data) });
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
    const exchangeRates = normalizeExchangeRates(req.body?.exchangeRates, currencySymbol);
    const whatsappNumber = cleanString(req.body?.whatsappNumber, 32);
    const phoneNumber = cleanString(req.body?.phoneNumber, 32);
    const defaultLanguage = req.body?.defaultLanguage === 'ar' ? 'ar' : 'en';
    const enableOrders = req.body?.enableOrders !== false;
    const boxUnitLabel = cleanString(req.body?.boxUnitLabel, 32) || 'Box';
    const boxUnitLabelAr = cleanString(req.body?.boxUnitLabelAr, 32) || 'صندوق';
    const itemUnitLabel = cleanString(req.body?.itemUnitLabel, 32) || 'Pcs';
    const itemUnitLabelAr = cleanString(req.body?.itemUnitLabelAr, 32) || 'حبة';

    const supabase = getSupabase();
    const { data: updated, error } = await supabase
      .from('stores')
      .update({
        store_name: storeName,
        store_name_ar: storeNameAr,
        store_subtitle: storeSubtitle,
        store_subtitle_ar: storeSubtitleAr,
        currency_symbol: currencySymbol,
        currency_position: currencyPosition,
        exchange_rates: exchangeRates,
        whatsapp_number: whatsappNumber,
        phone_number: phoneNumber,
        default_language: defaultLanguage,
        enable_orders: enableOrders,
        box_unit_label: boxUnitLabel,
        box_unit_label_ar: boxUnitLabelAr,
        item_unit_label: itemUnitLabel,
        item_unit_label_ar: itemUnitLabelAr,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.admin.storeId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update store settings: ${error.message}`);
    }

    res.json({ settings: serializeStore(updated) });
  })
);

export default router;
