import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  History,
  MessageCircle,
  PackageOpen,
  Phone,
  Search,
  ShoppingBag,
  Store,
  StoreIcon,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ApiError, api } from '../lib/api';
import { buildTelUrl, buildWhatsappUrl } from '../lib/format';
import {
  calculateOrderTotals,
  formatOrderTotalsText,
  hasAnyOrderTotal,
} from '../lib/order';
import {
  loadRecentOrders,
  removeSavedRecentOrder,
  saveNewRecentOrder,
  updateSavedRecentOrder,
} from '../lib/recentOrders';
import { LanguageToggle } from '../components/LanguageToggle';
import { BrandLogoLink } from '../components/BrandLogoLink';
import { ItemCard } from '../components/ItemCard';
import { ItemDetailModal } from '../components/ItemDetailModal';
import { OrderSummaryModal } from '../components/OrderSummaryModal';
import { RecentOrdersModal } from '../components/RecentOrdersModal';
import { Toast, type ToastMessage } from '../components/Toast';
import type {
  CatalogItem,
  LocalRecentOrder,
  OrderLineItem,
  OrderSelection,
  StoreSettings,
} from '../types';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Our Catalog',
  storeNameAr: 'كتالوج المنتجات',
  storeSubtitle: '',
  storeSubtitleAr: '',
  currencySymbol: '$',
  currencyPosition: 'before',
  whatsappNumber: '',
  phoneNumber: '',
  defaultLanguage: 'en',
  enableOrders: true,
  boxUnitLabel: 'Box',
  boxUnitLabelAr: 'صندوق',
  itemUnitLabel: 'Pcs',
  itemUnitLabelAr: 'حبة',
};

interface PublicCatalogProps {
  slug: string;
  onNavigateHome: () => void;
}

export function PublicCatalog({ slug, onNavigateHome }: PublicCatalogProps) {
  const { lang, t, applyDefaultLanguage } = useLanguage();
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('__all__');
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);

  // Client buy selections: itemId -> { boxQty, itemQty }
  const [selections, setSelections] = useState<Record<number, OrderSelection>>({});
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [recentOrders, setRecentOrders] = useState<LocalRecentOrder[]>(() =>
    loadRecentOrders(slug)
  );
  const [recentModalOpen, setRecentModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<LocalRecentOrder | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setError(null);
    setSearchQuery('');
    setSelectedCategory('__all__');
    setSelections({});
    setEditingOrder(null);
    setRecentOrders(loadRecentOrders(slug));

    api
      .getPublicCatalog(slug)
      .then((data) => {
        if (!active) return;
        setSettings(data.settings);
        setItems(data.items);
        setCategories(data.categories);
        applyDefaultLanguage(data.settings.defaultLanguage);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setNotFound(true);
        } else {
          setError(err instanceof Error ? err.message : t.errorGeneric);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const ordersEnabled = settings.enableOrders !== false;

  const displayStoreName =
    lang === 'ar'
      ? settings.storeNameAr || settings.storeName
      : settings.storeName || settings.storeNameAr;

  const displaySubtitle =
    lang === 'ar'
      ? settings.storeSubtitleAr || settings.storeSubtitle
      : settings.storeSubtitle || settings.storeSubtitleAr;

  useEffect(() => {
    document.title = notFound ? t.storeNotFoundTitle : displayStoreName || t.appTitle;
  }, [notFound, displayStoreName, t.appTitle, t.storeNotFoundTitle]);

  const handleToggleSelect = useCallback((item: CatalogItem) => {
    setSelections((prev) => {
      if (prev[item.id]) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      const defaultBox =
        item.pricePerBox !== null && item.pricePerItem === null ? 1 : 0;
      const defaultItem = defaultBox === 1 ? 0 : 1;
      return {
        ...prev,
        [item.id]: { boxQty: defaultBox, itemQty: defaultItem },
      };
    });
  }, []);

  const handleChangeQty = useCallback(
    (itemId: number, patch: Partial<OrderSelection>) => {
      setSelections((prev) => {
        const current = prev[itemId] || { boxQty: 0, itemQty: 0 };
        return {
          ...prev,
          [itemId]: { ...current, ...patch },
        };
      });
    },
    []
  );

  const handleRemoveSelection = useCallback((itemId: number) => {
    setSelections((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
  }, []);

  const handleClearSelections = useCallback(() => {
    setSelections({});
  }, []);

  const handleStartEditRecentOrder = useCallback(
    (order: LocalRecentOrder) => {
      const nextSelections: Record<number, OrderSelection> = {};
      for (const line of order.items) {
        nextSelections[line.itemId] = {
          boxQty: line.boxQty,
          itemQty: line.itemQty,
        };
      }
      setSelections(nextSelections);
      setEditingOrder(order);
      setRecentModalOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(t.editingLoadedToast(order.orderId));
    },
    [showToast, t]
  );

  const handleCancelEditOrder = useCallback(() => {
    setEditingOrder(null);
  }, []);

  const handleOrderCreated = useCallback(
    (saved: LocalRecentOrder) => {
      setRecentOrders(saveNewRecentOrder(slug, saved));
    },
    [slug]
  );

  const handleOrderUpdated = useCallback(
    (updated: LocalRecentOrder) => {
      setRecentOrders(updateSavedRecentOrder(slug, updated));
    },
    [slug]
  );

  const handleRemoveRecentOrder = useCallback(
    (orderId: number) => {
      setRecentOrders(removeSavedRecentOrder(slug, orderId));
      setEditingOrder((prev) => (prev?.orderId === orderId ? null : prev));
    },
    [slug]
  );

  const orderLines: OrderLineItem[] = useMemo(() => {
    const out: OrderLineItem[] = [];
    for (const item of items) {
      const sel = selections[item.id];
      if (!sel) continue;
      out.push({
        itemId: item.id,
        name: item.name,
        capacity: item.capacity,
        currency: item.currency || settings.currencySymbol,
        itemCurrency: item.itemCurrency || item.currency || settings.currencySymbol,
        boxCurrency: item.boxCurrency || item.currency || settings.currencySymbol,
        pricePerBox: item.pricePerBox,
        pricePerItem: item.pricePerItem,
        boxQty: sel.boxQty,
        itemQty: sel.itemQty,
      });
    }
    return out;
  }, [items, selections, settings.currencySymbol]);

  const floatingTotals = useMemo(
    () => calculateOrderTotals(orderLines, settings),
    [orderLines, settings]
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== '__all__' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [item.name, item.capacity, item.description, item.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery, selectedCategory]);

  const whatsappHref = settings.whatsappNumber
    ? buildWhatsappUrl(settings.whatsappNumber, t.whatsappStoreGreeting)
    : null;
  const phoneHref = settings.phoneNumber ? buildTelUrl(settings.phoneNumber) : null;
  const hasFilters = Boolean(searchQuery.trim() || selectedCategory !== '__all__');

  // Store not found or suspended
  if (!loading && notFound) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <header className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateHome();
              }}
              className="flex items-center gap-2 text-sm font-extrabold text-slate-900"
            >
              <StoreIcon className="h-5 w-5 text-emerald-600" />
              <span>{t.appTitle}</span>
            </a>
            <LanguageToggle compact />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <div className="max-w-md rounded-3xl border border-slate-200/90 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Store className="h-7 w-7" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {t.storeNotFoundTitle}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500">
              {t.storeNotFoundDesc}
            </p>
            <button
              type="button"
              onClick={onNavigateHome}
              className="mt-6 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              {t.goHome}
            </button>
          </div>
        </main>

        <footer className="border-t border-slate-200/70 bg-white/70">
          <BrandLogoLink />
        </footer>
      </div>
    );
  }

  return (
    <div
      className={`flex min-h-screen flex-col bg-slate-50 ${
        orderLines.length > 0 ? 'pb-24' : ''
      }`}
    >
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-xs sm:h-10 sm:w-10 sm:rounded-xl">
              <Store className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 sm:text-lg">
                {displayStoreName}
              </h1>
              {displaySubtitle && (
                <p className="truncate text-[11px] text-slate-500 sm:text-sm">
                  {displaySubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {phoneHref && (
              <a
                href={phoneHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 sm:px-3 sm:py-1.5"
                aria-label={t.callUs}
              >
                <Phone className="h-3.5 w-3.5 text-slate-600" />
                <span className="hidden sm:inline">{t.callUs}</span>
              </a>
            )}

            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 p-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700 sm:px-3.5 sm:py-1.5"
                aria-label={t.whatsappOrder}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.whatsappOrder}</span>
              </a>
            )}

            <LanguageToggle compact />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6">
        {/* Search & Categories */}
        {!loading && items.length > 0 && (
          <div className="mb-4 space-y-2.5 sm:mb-6 sm:space-y-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
              <div className="relative w-full max-w-xl flex-1">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-9 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 sm:rounded-2xl sm:py-2.5 sm:ps-10 sm:pe-10"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label={t.clearFilters}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-slate-500 sm:text-xs">
                  {t.itemsCount(filteredItems.length)}
                </div>

                {ordersEnabled && recentOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRecentModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-700 shadow-2xs transition hover:border-emerald-300 hover:text-emerald-800 sm:text-xs"
                  >
                    <History className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{t.recentOrdersBtn(recentOrders.length)}</span>
                  </button>
                )}
              </div>
            </div>

            {categories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('__all__')}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition sm:px-3.5 sm:py-1.5 sm:text-xs ${
                    selectedCategory === '__all__'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {t.allCategories}
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`max-w-full truncate rounded-full px-3 py-1 text-[11px] font-semibold transition sm:px-3.5 sm:py-1.5 sm:text-xs ${
                      selectedCategory === cat
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Active Edit-Order Mode Banner */}
        {ordersEnabled && editingOrder && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 shadow-2xs">
            <div className="flex min-w-0 items-center gap-2">
              <Edit3 className="h-4 w-4 shrink-0 text-amber-700" />
              <span className="font-bold">
                {t.editingOrderBanner(editingOrder.orderId)}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {orderLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setOrderModalOpen(true)}
                  className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-700"
                >
                  {t.reviewChangesBtn}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  handleCancelEditOrder();
                  handleClearSelections();
                }}
                className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 transition hover:bg-amber-100"
              >
                {t.cancelEditOrder}
              </button>
            </div>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
              >
                <div className="aspect-[4/3] animate-pulse bg-slate-200/70" />
                <div className="space-y-3 p-4">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200/80" />
                  <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-12 animate-pulse rounded-xl bg-slate-100" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Error state */}
        {!loading && error && (
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* Empty catalog */}
        {!loading && !error && items.length === 0 && (
          <div className="mx-auto my-12 flex max-w-md flex-col items-center rounded-3xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <PackageOpen className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">{t.emptyCatalogTitle}</h2>
            <p className="mt-1.5 text-sm text-slate-500">{t.emptyCatalogDesc}</p>
          </div>
        )}

        {/* No search matches */}
        {!loading && !error && items.length > 0 && filteredItems.length === 0 && (
          <div className="mx-auto my-10 flex max-w-md flex-col items-center rounded-3xl border border-slate-200/80 bg-white px-6 py-10 text-center shadow-xs">
            <h2 className="text-base font-bold text-slate-900">
              {t.noSearchResultsTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-500">{t.noSearchResultsDesc}</p>
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('__all__');
                }}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                {t.clearFilters}
              </button>
            )}
          </div>
        )}

        {/* Catalog Grid */}
        {!loading && !error && filteredItems.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {filteredItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                settings={settings}
                ordersEnabled={ordersEnabled}
                selection={selections[item.id]}
                onToggleSelect={handleToggleSelect}
                onChangeQty={handleChangeQty}
                onSelect={setSelectedItem}
              />
            ))}
          </div>
        )}
      </main>

      {/* Floating Bottom Order Bar */}
      {ordersEnabled && orderLines.length > 0 && (
        <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-2xl sm:inset-x-4 sm:bottom-4">
          <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-slate-900/95 px-3 py-2.5 text-white shadow-2xl ring-1 ring-slate-700/80 backdrop-blur-md sm:gap-3 sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white sm:h-10 sm:w-10">
                <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold sm:text-sm">
                  {t.selectedItemsCount(orderLines.length)}
                </div>
                {hasAnyOrderTotal(floatingTotals) && (
                  <div
                    dir="ltr"
                    className="truncate text-start text-[11px] font-semibold text-emerald-300 sm:text-xs"
                  >
                    {formatOrderTotalsText(floatingTotals)}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOrderModalOpen(true)}
              className="shrink-0 whitespace-nowrap rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-emerald-400 active:scale-[0.98] sm:px-4 sm:py-2.5"
            >
              {editingOrder ? t.reviewChangesBtn : t.reviewOrder}
            </button>
          </div>
        </div>
      )}

      {/* Subtle Footer */}
      <footer className="border-t border-slate-200/70 bg-white/70 pt-4 pb-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:px-6">
          <span>{t.footerNote}</span>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="font-medium text-slate-400 transition hover:text-slate-700"
          >
            {t.ownerLoginLink}
          </a>
        </div>
        <BrandLogoLink />
      </footer>

      <ItemDetailModal
        item={selectedItem}
        settings={settings}
        ordersEnabled={ordersEnabled}
        selection={selectedItem ? selections[selectedItem.id] : undefined}
        onToggleSelect={handleToggleSelect}
        onChangeQty={handleChangeQty}
        onClose={() => setSelectedItem(null)}
      />

      <OrderSummaryModal
        open={orderModalOpen}
        slug={slug}
        storeDisplayName={displayStoreName}
        settings={settings}
        lines={orderLines}
        editingOrder={editingOrder}
        onChangeQty={handleChangeQty}
        onRemoveItem={handleRemoveSelection}
        onClearAll={handleClearSelections}
        onCancelEdit={handleCancelEditOrder}
        onOrderCreated={handleOrderCreated}
        onOrderUpdated={handleOrderUpdated}
        onCopied={() => showToast(t.orderCopiedToast)}
        onClose={() => setOrderModalOpen(false)}
      />

      <RecentOrdersModal
        open={recentModalOpen}
        storeDisplayName={displayStoreName}
        settings={settings}
        orders={recentOrders}
        onEditOrder={handleStartEditRecentOrder}
        onRemoveOrder={handleRemoveRecentOrder}
        onClose={() => setRecentModalOpen(false)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
