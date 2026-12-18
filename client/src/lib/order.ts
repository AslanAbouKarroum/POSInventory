import type { Translations } from '../i18n/translations';
import type { Language, OrderLineItem, StoreSettings } from '../types';
import { formatPrice } from './format';

export interface CurrencyTotal {
  currency: string;
  amount: number;
  formatted: string;
}

export function getUnitLabels(settings: StoreSettings, lang: Language) {
  const boxLabel =
    lang === 'ar'
      ? settings.boxUnitLabelAr || 'صندوق'
      : settings.boxUnitLabel || 'Box';
  const itemLabel =
    lang === 'ar'
      ? settings.itemUnitLabelAr || 'حبة'
      : settings.itemUnitLabel || 'Pcs';
  return { boxLabel, itemLabel };
}

export function formatOrderQty(
  boxQty: number,
  itemQty: number,
  settings: StoreSettings,
  lang: Language
): string {
  const { boxLabel, itemLabel } = getUnitLabels(settings, lang);
  const parts: string[] = [];
  if (boxQty > 0) parts.push(`${boxQty} ${boxLabel}`);
  if (itemQty > 0) parts.push(`${itemQty} ${itemLabel}`);
  return parts.join(lang === 'ar' ? '، ' : ', ');
}

function getLineCurrencies(line: OrderLineItem, settings: StoreSettings) {
  const fallback = (line.currency || settings.currencySymbol || '$').trim() || '$';
  const boxCurrency = (line.boxCurrency || fallback).trim() || fallback;
  const itemCurrency = (line.itemCurrency || fallback).trim() || fallback;
  return { boxCurrency, itemCurrency };
}

/**
 * Calculates subtotals for a single order line grouped by currency.
 * If Box and Pcs use the same currency they are combined; if different
 * (e.g. Box in $ and Pcs in LBP), they stay separate so currencies never mix.
 */
export function calculateLineSubtotals(
  line: OrderLineItem,
  settings: StoreSettings
): CurrencyTotal[] {
  const { boxCurrency, itemCurrency } = getLineCurrencies(line, settings);
  const byCurrency = new Map<string, number>();

  if (line.boxQty > 0 && line.pricePerBox !== null && line.pricePerBox !== undefined) {
    const amount = line.boxQty * line.pricePerBox;
    byCurrency.set(boxCurrency, (byCurrency.get(boxCurrency) || 0) + amount);
  }

  if (line.itemQty > 0 && line.pricePerItem !== null && line.pricePerItem !== undefined) {
    const amount = line.itemQty * line.pricePerItem;
    byCurrency.set(itemCurrency, (byCurrency.get(itemCurrency) || 0) + amount);
  }

  const out: CurrencyTotal[] = [];
  for (const [currency, amount] of byCurrency.entries()) {
    const rounded = Math.round(amount * 100) / 100;
    const formatted = formatPrice(rounded, settings, currency) || `${rounded} ${currency}`;
    out.push({ currency, amount: rounded, formatted });
  }
  return out;
}

export function formatLineSubtotalText(
  line: OrderLineItem,
  settings: StoreSettings
): string | null {
  const subtotals = calculateLineSubtotals(line, settings);
  if (subtotals.length === 0) return null;
  return subtotals.map((s) => s.formatted).join(' + ');
}

export function calculateTotalsByCurrency(
  lines: OrderLineItem[],
  settings: StoreSettings
): CurrencyTotal[] {
  const byCurrency = new Map<string, number>();

  for (const line of lines) {
    const lineTotals = calculateLineSubtotals(line, settings);
    for (const entry of lineTotals) {
      if (entry.amount <= 0) continue;
      byCurrency.set(entry.currency, (byCurrency.get(entry.currency) || 0) + entry.amount);
    }
  }

  const results: CurrencyTotal[] = [];
  for (const [currency, amount] of byCurrency.entries()) {
    const rounded = Math.round(amount * 100) / 100;
    const formatted = formatPrice(rounded, settings, currency) || `${rounded} ${currency}`;
    results.push({ currency, amount: rounded, formatted });
  }
  return results;
}

export function buildOrderText(params: {
  storeName: string;
  customerName?: string;
  customerPhone?: string;
  customerNote?: string;
  lines: OrderLineItem[];
  settings: StoreSettings;
  lang: Language;
  t: Translations;
}): string {
  const {
    storeName,
    customerName,
    customerPhone,
    customerNote,
    lines,
    settings,
    lang,
    t,
  } = params;

  const out: string[] = [t.whatsappOrderHeader(storeName), ''];

  lines.forEach((line, idx) => {
    const label = [line.name || `#${line.itemId}`, line.capacity ? `(${line.capacity})` : '']
      .filter(Boolean)
      .join(' ');
    const qtyStr = formatOrderQty(line.boxQty, line.itemQty, settings, lang);
    const subtotalText = formatLineSubtotalText(line, settings);
    const priceStr = subtotalText ? ` — ${subtotalText}` : '';
    out.push(`${idx + 1}. ${label}: ${qtyStr}${priceStr}`);
  });

  const totals = calculateTotalsByCurrency(lines, settings);
  if (totals.length > 0) {
    out.push('');
    out.push(`${t.whatsappOrderTotal}: ${totals.map((x) => x.formatted).join(' + ')}`);
  }

  if (customerName?.trim() || customerPhone?.trim() || customerNote?.trim()) {
    out.push('');
    if (customerName?.trim()) out.push(t.whatsappOrderCustomer(customerName.trim()));
    if (customerPhone?.trim()) out.push(t.whatsappOrderPhone(customerPhone.trim()));
    if (customerNote?.trim()) out.push(t.whatsappOrderNote(customerNote.trim()));
  }

  return out.join('\n');
}
