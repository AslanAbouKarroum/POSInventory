import { useEffect, useMemo, useState } from 'react';
import {
  MessageCircle,
  PackageOpen,
  Phone,
  Search,
  Store,
  StoreIcon,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ApiError, api } from '../lib/api';
import { buildTelUrl, buildWhatsappUrl } from '../lib/format';
import { LanguageToggle } from '../components/LanguageToggle';
import { ItemCard } from '../components/ItemCard';
import { ItemDetailModal } from '../components/ItemDetailModal';
import type { CatalogItem, StoreSettings } from '../types';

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

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setError(null);
    setSearchQuery('');
    setSelectedCategory('__all__');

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

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategory !== '__all__' && item.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [item.name, item.description, item.category]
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
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
              <Store className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                {displayStoreName}
              </h1>
              {displaySubtitle && (
                <p className="truncate text-xs text-slate-500 sm:text-sm">
                  {displaySubtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {phoneHref && (
              <a
                href={phoneHref}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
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
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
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
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
        {/* Search & Categories */}
        {!loading && items.length > 0 && (
          <div className="mb-6 space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative max-w-xl flex-1">
                <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 ps-10 pe-10 text-sm text-slate-900 shadow-xs placeholder:text-slate-400 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute end-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    aria-label={t.clearFilters}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <div className="text-xs font-semibold text-slate-500">
                {t.itemsCount(filteredItems.length)}
              </div>
            </div>

            {categories.length > 0 && (
              <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('__all__')}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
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
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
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
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                settings={settings}
                onSelect={setSelectedItem}
              />
            ))}
          </div>
        )}
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-slate-200/70 bg-white/70 py-5">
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
      </footer>

      <ItemDetailModal
        item={selectedItem}
        settings={settings}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
