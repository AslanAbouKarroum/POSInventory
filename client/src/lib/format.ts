import type { StoreSettings } from '../types';

export function formatPrice(
  value: number | null | undefined,
  settings: Pick<StoreSettings, 'currencySymbol' | 'currencyPosition'>
): string | null {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return null;
  }

  const hasFraction = Math.abs(value % 1) > 0.0001;
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);

  const symbol = (settings.currencySymbol || '$').trim();
  if (!symbol) return formattedNumber;

  const needsSpace = symbol.length > 1;
  if (settings.currencyPosition === 'after') {
    return `${formattedNumber}${needsSpace ? ' ' : ''}${symbol}`;
  }
  return `${symbol}${needsSpace ? ' ' : ''}${formattedNumber}`;
}

export function buildWhatsappUrl(phone: string, message?: string): string | null {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return null;
  const base = `https://wa.me/${digits}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function buildTelUrl(phone: string): string | null {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return null;
  return `tel:${cleaned}`;
}
