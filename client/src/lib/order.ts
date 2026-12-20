import type { Translations } from '../i18n/translations';
import type { Language, OrderLineItem, StoreSettings } from '../types';
import { formatPrice } from './format';

export interface CurrencyTotal {
  currency: string;
  amount: number;
  formatted: string;
}

export interface OrderTotalsSummary {
  /** Equivalent full totals converted across the store's base currency + configured exchange rates */
  equivalentTotals: CurrencyTotal[];
  /** Any extra amounts in currencies that do not have a configured exchange rate */
  unconvertedTotals: CurrencyTotal[];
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

/**
 * Formats an item's box capacity (how many pcs per 1 box).
 * Pure numeric values like "12" render as "12 Pcs / Box" (or "12 حبة / صندوق").
 * Legacy free-text values like "1L" pass through untouched.
 */
export function formatBoxCapacity(
  capacity: string | null | undefined,
  settings: StoreSettings,
  lang: Language
): string | null {
  if (!capacity) return null;
  const trimmed = capacity.trim();
  if (!trimmed) return null;

  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const { boxLabel, itemLabel } = getUnitLabels(settings, lang);
    return `${trimmed} ${itemLabel} / ${boxLabel}`;
  }
  return trimmed;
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
 * Calculates raw subtotals for a single order line grouped by currency.
 * Box and Pcs prices are always used strictly as entered by the store owner.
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

/**
 * Computes the order total converted into ALL currencies configured by the store owner
 * (store base currency + every currency in settings.exchangeRates).
 *
 * Example: Base = $, exchangeRates = { LBP: 90000 }
 * Items: 2 pcs @ $1 ($2) + 1 box @ 90,000 LBP ($1) => base total = $3
 * equivalentTotals => [$3, 270,000 LBP]
 */
export function calculateOrderTotals(
  lines: OrderLineItem[],
  settings: StoreSettings
): OrderTotalsSummary {
  const baseSymbol = (settings.currencySymbol || '$').trim() || '$';
  const baseUpper = baseSymbol.toUpperCase();

  // Ordered list of currencies participating in exchange conversion
  const rateEntries: Array<{ symbol: string; upper: string; rate: number }> = [
    { symbol: baseSymbol, upper: baseUpper, rate: 1 },
  ];
  const rateMap = new Map<string, { symbol: string; rate: number }>();
  rateMap.set(baseUpper, { symbol: baseSymbol, rate: 1 });

  const rawRates = settings.exchangeRates || {};
  for (const [code, rate] of Object.entries(rawRates)) {
    const cleanCode = code.trim();
    const upper = cleanCode.toUpperCase();
    if (!cleanCode || upper === baseUpper) continue;
    if (!Number.isFinite(rate) || rate <= 0) continue;
    if (!rateMap.has(upper)) {
      rateMap.set(upper, { symbol: cleanCode, rate });
      rateEntries.push({ symbol: cleanCode, upper, rate });
    }
  }

  let totalInBase = 0;
  let hasConverted = false;
  const unconvertedMap = new Map<string, { symbol: string; amount: number }>();

  for (const line of lines) {
    const lineTotals = calculateLineSubtotals(line, settings);
    for (const entry of lineTotals) {
      if (entry.amount <= 0) continue;
      const upper = entry.currency.trim().toUpperCase();
      const rateInfo = rateMap.get(upper);
      if (rateInfo) {
        totalInBase += entry.amount / rateInfo.rate;
        hasConverted = true;
      } else {
        const existing = unconvertedMap.get(upper);
        if (existing) {
          existing.amount += entry.amount;
        } else {
          unconvertedMap.set(upper, { symbol: entry.currency, amount: entry.amount });
        }
      }
    }
  }

  const equivalentTotals: CurrencyTotal[] = [];
  if (hasConverted && totalInBase > 0) {
    for (const entry of rateEntries) {
      const converted = Math.round(totalInBase * entry.rate * 100) / 100;
      const formatted =
        formatPrice(converted, settings, entry.symbol) || `${converted} ${entry.symbol}`;
      equivalentTotals.push({
        currency: entry.symbol,
        amount: converted,
        formatted,
      });
    }
  }

  const unconvertedTotals: CurrencyTotal[] = [];
  for (const entry of unconvertedMap.values()) {
    const rounded = Math.round(entry.amount * 100) / 100;
    const formatted =
      formatPrice(rounded, settings, entry.symbol) || `${rounded} ${entry.symbol}`;
    unconvertedTotals.push({
      currency: entry.symbol,
      amount: rounded,
      formatted,
    });
  }

  return { equivalentTotals, unconvertedTotals };
}

export function hasAnyOrderTotal(summary: OrderTotalsSummary): boolean {
  return summary.equivalentTotals.length > 0 || summary.unconvertedTotals.length > 0;
}

/**
 * Formats OrderTotalsSummary as a clean string:
 * - Equivalent converted currencies separated by " , " (e.g. "$3 , 270,000 LBP")
 * - Any extra unconverted currencies appended with " + "
 */
export function formatOrderTotalsText(summary: OrderTotalsSummary): string {
  const eqPart = summary.equivalentTotals.map((t) => t.formatted).join(' , ');
  const uncPart = summary.unconvertedTotals.map((t) => t.formatted).join(' + ');
  if (eqPart && uncPart) return `${eqPart} + ${uncPart}`;
  return eqPart || uncPart;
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
    const capText = formatBoxCapacity(line.capacity, settings, lang);
    const label = [line.name || `#${line.itemId}`, capText ? `(${capText})` : '']
      .filter(Boolean)
      .join(' ');
    const qtyStr = formatOrderQty(line.boxQty, line.itemQty, settings, lang);
    const subtotalText = formatLineSubtotalText(line, settings);
    const priceStr = subtotalText ? ` — ${subtotalText}` : '';
    out.push(`${idx + 1}. ${label}: ${qtyStr}${priceStr}`);
  });

  const totalsSummary = calculateOrderTotals(lines, settings);
  if (hasAnyOrderTotal(totalsSummary)) {
    out.push('');
    out.push(`${t.whatsappOrderTotal}: ${formatOrderTotalsText(totalsSummary)}`);
  }

  if (customerName?.trim() || customerPhone?.trim() || customerNote?.trim()) {
    out.push('');
    if (customerName?.trim()) out.push(t.whatsappOrderCustomer(customerName.trim()));
    if (customerPhone?.trim()) out.push(t.whatsappOrderPhone(customerPhone.trim()));
    if (customerNote?.trim()) out.push(t.whatsappOrderNote(customerNote.trim()));
  }

  return out.join('\n');
}
