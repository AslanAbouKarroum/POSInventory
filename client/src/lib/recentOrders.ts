import type { LocalRecentOrder } from '../types';

const STORAGE_PREFIX = 'pos_catalog_recent_orders:';
const MAX_SAVED_ORDERS = 15;

function storageKey(slug: string) {
  return `${STORAGE_PREFIX}${slug.trim().toLowerCase()}`;
}

export function loadRecentOrders(slug: string): LocalRecentOrder[] {
  if (!slug) return [];
  try {
    const raw = localStorage.getItem(storageKey(slug));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (o): o is LocalRecentOrder =>
        Boolean(o) &&
        typeof o.orderId === 'number' &&
        typeof o.editToken === 'string' &&
        Array.isArray(o.items)
    );
  } catch {
    return [];
  }
}

function persistRecentOrders(slug: string, list: LocalRecentOrder[]): LocalRecentOrder[] {
  const trimmed = list.slice(0, MAX_SAVED_ORDERS);
  try {
    localStorage.setItem(storageKey(slug), JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota / private-mode errors
  }
  return trimmed;
}

export function saveNewRecentOrder(
  slug: string,
  order: LocalRecentOrder
): LocalRecentOrder[] {
  const existing = loadRecentOrders(slug).filter((o) => o.orderId !== order.orderId);
  return persistRecentOrders(slug, [order, ...existing]);
}

export function updateSavedRecentOrder(
  slug: string,
  updated: LocalRecentOrder
): LocalRecentOrder[] {
  const existing = loadRecentOrders(slug);
  const found = existing.some((o) => o.orderId === updated.orderId);
  const next = found
    ? existing.map((o) => (o.orderId === updated.orderId ? updated : o))
    : [updated, ...existing];
  return persistRecentOrders(slug, next);
}

export function removeSavedRecentOrder(slug: string, orderId: number): LocalRecentOrder[] {
  const existing = loadRecentOrders(slug).filter((o) => o.orderId !== orderId);
  return persistRecentOrders(slug, existing);
}
