import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImageOff,
  Layers,
  Link2,
  LogOut,
  MessageCircle,
  Package,
  PackagePlus,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../lib/api';
import { buildTelUrl, buildWhatsappUrl, formatPrice } from '../lib/format';
import {
  calculateOrderTotals,
  formatBoxCapacity,
  formatLineSubtotalText,
  formatOrderQty,
  hasAnyOrderTotal,
} from '../lib/order';
import { LanguageToggle } from '../components/LanguageToggle';
import { BrandLogoLink } from '../components/BrandLogoLink';
import { ItemFormModal } from '../components/ItemFormModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { Toast, type ToastMessage } from '../components/Toast';
import type { AdminItem, AdminUser, StoreOrder, StoreSettings } from '../types';

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Our Catalog',
  storeNameAr: 'كتالوج المنتجات',
  storeSubtitle: '',
  storeSubtitleAr: '',
  currencySymbol: '$',
  currencyPosition: 'before',
  exchangeRates: {},
  whatsappNumber: '',
  phoneNumber: '',
  defaultLanguage: 'en',
  enableOrders: true,
  boxUnitLabel: 'Box',
  boxUnitLabelAr: 'صندوق',
  itemUnitLabel: 'Pcs',
  itemUnitLabelAr: 'حبة',
};

interface ExchangeRateDraft {
  id: number;
  currency: string;
  rate: string;
}

function ratesRecordToDrafts(rates?: Record<string, number>): ExchangeRateDraft[] {
  return Object.entries(rates || {}).map(([currency, rate], idx) => ({
    id: idx + 1,
    currency,
    rate: String(rate),
  }));
}

type AdminTab = 'items' | 'orders' | 'settings';
type VisibilityFilter = 'all' | 'visible' | 'hidden';
type OrderStatusFilter = 'all' | 'new' | 'completed';

export function AdminPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { lang, t } = useLanguage();

  // Auth state
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [admin, setAdmin] = useState<AdminUser | null>(null);

  // Dashboard data state
  const [activeTab, setActiveTab] = useState<AdminTab>('items');
  const [items, setItems] = useState<AdminItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [ordersFilter, setOrdersFilter] = useState<OrderStatusFilter>('all');
  const [ordersRefreshing, setOrdersRefreshing] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState<StoreOrder | null>(null);
  const [deleteOrderLoading, setDeleteOrderLoading] = useState(false);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [dataLoading, setDataLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<VisibilityFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('__all__');

  // Item Modal state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AdminItem | null>(null);
  const [itemSaving, setItemSaving] = useState(false);
  const [itemFormError, setItemFormError] = useState<string | null>(null);

  // Delete modal state
  const [deletingItem, setDeletingItem] = useState<AdminItem | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Settings form state
  const [settingsForm, setSettingsForm] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [rateDrafts, setRateDrafts] = useState<ExchangeRateDraft[]>([]);
  const [settingsSaving, setSettingsSaving] = useState(false);

  // Credentials form state
  const [credUsername, setCredUsername] = useState('');
  const [credCurrentPassword, setCredCurrentPassword] = useState('');
  const [credNewPassword, setCredNewPassword] = useState('');
  const [credSaving, setCredSaving] = useState(false);
  const [credError, setCredError] = useState<string | null>(null);

  // Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    document.title = `${t.adminPortal} — ${t.appTitle}`;
  }, [t.adminPortal, t.appTitle]);

  const loadDashboardData = useCallback(async () => {
    setDataLoading(true);
    try {
      const [itemsRes, settingsRes, ordersRes] = await Promise.all([
        api.getAdminItems(),
        api.getSettings(),
        api.getAdminOrders(),
      ]);
      setItems(itemsRes.items);
      setCategories(itemsRes.categories);
      setSettings(settingsRes.settings);
      setSettingsForm(settingsRes.settings);
      setRateDrafts(ratesRecordToDrafts(settingsRes.settings.exchangeRates));
      setOrders(ordersRes.orders);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setDataLoading(false);
    }
  }, [showToast, t.errorGeneric]);

  const refreshOrders = async () => {
    setOrdersRefreshing(true);
    try {
      const res = await api.getAdminOrders();
      setOrders(res.orders);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setOrdersRefreshing(false);
    }
  };

  const handleToggleOrderStatus = async (order: StoreOrder) => {
    const nextStatus = order.status === 'completed' ? 'new' : 'completed';
    try {
      const res = await api.updateOrderStatus(order.id, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      showToast(t.orderUpdatedToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    }
  };

  const handleConfirmDeleteOrder = async () => {
    if (!deletingOrder) return;
    setDeleteOrderLoading(true);
    try {
      await api.deleteOrder(deletingOrder.id);
      setOrders((prev) => prev.filter((o) => o.id !== deletingOrder.id));
      setDeletingOrder(null);
      showToast(t.orderDeletedToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setDeleteOrderLoading(false);
    }
  };

  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        if (!res.authenticated || !res.admin) {
          onNavigate('/');
          return;
        }
        if (res.admin.role === 'super_admin') {
          onNavigate('/super-admin');
          return;
        }
        setAdmin(res.admin);
        setCredUsername(res.admin.username);
      })
      .catch(() => {
        onNavigate('/');
      })
      .finally(() => setCheckingAuth(false));
  }, [onNavigate]);

  useEffect(() => {
    if (admin) {
      loadDashboardData();
    }
  }, [admin, loadDashboardData]);

  const storeSlug = settings.slug || admin?.storeSlug || '';
  const clientCatalogPath = storeSlug ? `/s/${storeSlug}` : '/';
  const clientCatalogUrl = `${window.location.origin}${clientCatalogPath}`;

  const displayStoreName =
    lang === 'ar'
      ? settings.storeNameAr || settings.storeName
      : settings.storeName || settings.storeNameAr;

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      onNavigate('/');
    }
  };

  const handleCopyClientLink = async () => {
    try {
      await navigator.clipboard.writeText(clientCatalogUrl);
      showToast(t.linkCopied);
    } catch {
      window.prompt(t.copyLink, clientCatalogUrl);
    }
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setItemFormError(null);
    setItemModalOpen(true);
  };

  const openEditModal = (item: AdminItem) => {
    setEditingItem(item);
    setItemFormError(null);
    setItemModalOpen(true);
  };

  const handleSaveItem = async (formData: FormData) => {
    setItemSaving(true);
    setItemFormError(null);
    try {
      if (editingItem) {
        const res = await api.updateItem(editingItem.id, formData);
        setItems((prev) => prev.map((it) => (it.id === res.item.id ? res.item : it)));
        showToast(t.itemSavedToast);
      } else {
        const res = await api.createItem(formData);
        setItems((prev) => [res.item, ...prev]);
        showToast(t.itemCreatedToast);
      }
      setItemModalOpen(false);
      setEditingItem(null);
      const refreshed = await api.getAdminItems();
      setItems(refreshed.items);
      setCategories(refreshed.categories);
    } catch (err) {
      setItemFormError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setItemSaving(false);
    }
  };

  const handleToggleVisibility = async (item: AdminItem) => {
    const nextVisible = !item.isVisible;
    try {
      const res = await api.toggleItemVisibility(item.id, nextVisible);
      setItems((prev) => prev.map((it) => (it.id === res.item.id ? res.item : it)));
      showToast(nextVisible ? t.itemShownToast : t.itemHiddenToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleteLoading(true);
    try {
      await api.deleteItem(deletingItem.id);
      setItems((prev) => prev.filter((it) => it.id !== deletingItem.id));
      setDeletingItem(null);
      showToast(t.itemDeletedToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleAddRateDraft = (presetCurrency = '') => {
    setRateDrafts((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), currency: presetCurrency, rate: '' },
    ]);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    try {
      const baseUpper = (settingsForm.currencySymbol || '$').trim().toUpperCase();
      const nextRates: Record<string, number> = {};
      for (const draft of rateDrafts) {
        const code = draft.currency.trim();
        const num = Number(draft.rate.replace(',', '.'));
        if (!code || code.toUpperCase() === baseUpper) continue;
        if (Number.isFinite(num) && num > 0) {
          nextRates[code] = num;
        }
      }

      const res = await api.updateSettings({
        ...settingsForm,
        exchangeRates: nextRates,
      });
      setSettings(res.settings);
      setSettingsForm(res.settings);
      setRateDrafts(ratesRecordToDrafts(res.settings.exchangeRates));
      showToast(t.settingsSavedToast);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleSaveCredentials = async (e: FormEvent) => {
    e.preventDefault();
    setCredError(null);
    setCredSaving(true);
    try {
      const res = await api.updateCredentials({
        currentPassword: credCurrentPassword,
        newUsername: credUsername,
        newPassword: credNewPassword,
      });
      setAdmin(res.admin);
      setCredUsername(res.admin.username);
      setCredCurrentPassword('');
      setCredNewPassword('');
      showToast(t.credentialsSavedToast);
    } catch (err) {
      setCredError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setCredSaving(false);
    }
  };

  const stats = useMemo(() => {
    const visible = items.filter((it) => it.isVisible).length;
    return {
      total: items.length,
      visible,
      hidden: items.length - visible,
    };
  }, [items]);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'new').length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    if (ordersFilter === 'all') return orders;
    return orders.filter((o) => o.status === ordersFilter);
  }, [orders, ordersFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (visibilityFilter === 'visible' && !item.isVisible) return false;
      if (visibilityFilter === 'hidden' && item.isVisible) return false;
      if (categoryFilter !== '__all__' && item.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [item.name, item.capacity, item.description, item.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery, visibilityFilter, categoryFilter]);

  if (checkingAuth || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-500">{t.loading}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs sm:h-10 sm:w-10 sm:rounded-xl">
              <Store className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-slate-900 sm:text-lg">
                {displayStoreName || t.dashboardTitle}
              </h1>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs">
                @{admin.username}
                {storeSlug ? ` · /s/${storeSlug}` : ''}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {storeSlug && (
              <>
                <button
                  type="button"
                  onClick={handleCopyClientLink}
                  title={t.copyLink}
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 p-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 sm:px-3.5 sm:py-1.5"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.copyLink}</span>
                </button>

                <a
                  href={clientCatalogPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t.openCatalog}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:px-3 sm:py-1.5"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.openCatalog}</span>
                </a>
              </>
            )}

            <LanguageToggle compact />

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:px-3 sm:py-1.5"
              title={t.signOut}
              aria-label={t.signOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto grid max-w-6xl grid-cols-3 px-2 sm:flex sm:items-center sm:gap-1 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`inline-flex min-w-0 items-center justify-center gap-1.5 border-b-2 px-1.5 py-2 text-xs font-bold transition sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
              activeTab === 'items'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Package className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="truncate">{t.tabItems}</span>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 sm:px-2 sm:text-[11px]">
              {stats.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className={`inline-flex min-w-0 items-center justify-center gap-1.5 border-b-2 px-1.5 py-2 text-xs font-bold transition sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
              activeTab === 'orders'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="truncate">{t.tabOrders}</span>
            {newOrdersCount > 0 ? (
              <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white sm:px-2 sm:text-[11px]">
                {newOrdersCount}
              </span>
            ) : (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 sm:px-2 sm:text-[11px]">
                {orders.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex min-w-0 items-center justify-center gap-1.5 border-b-2 px-1.5 py-2 text-xs font-bold transition sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
              activeTab === 'settings'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Settings className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="truncate">{t.tabSettings}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6">
        {/* Default Password Warning */}
        {admin.mustChangePassword && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
              <span className="font-medium">{t.defaultPasswordWarning}</span>
            </div>
            {activeTab !== 'settings' && (
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
              >
                {t.goToSettings}
              </button>
            )}
          </div>
        )}

        {/* ITEMS TAB */}
        {activeTab === 'items' && (
          <div className="space-y-5">
            {/* Stats + Add CTA */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-3">
                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs sm:rounded-2xl sm:px-4 sm:py-2.5">
                  <div className="truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                    {t.statTotal}
                  </div>
                  <div className="text-base font-extrabold text-slate-900 sm:text-lg">
                    {stats.total}
                  </div>
                </div>
                <div className="min-w-0 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-2.5 py-2 shadow-2xs sm:rounded-2xl sm:px-4 sm:py-2.5">
                  <div className="truncate text-[10px] font-semibold text-emerald-700 sm:text-[11px]">
                    {t.statVisible}
                  </div>
                  <div className="text-base font-extrabold text-emerald-900 sm:text-lg">
                    {stats.visible}
                  </div>
                </div>
                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs sm:rounded-2xl sm:px-4 sm:py-2.5">
                  <div className="truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                    {t.statHidden}
                  </div>
                  <div className="text-base font-extrabold text-slate-600 sm:text-lg">
                    {stats.hidden}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] sm:rounded-2xl sm:px-5 sm:py-3"
              >
                <Plus className="h-4 w-4" />
                <span>{t.addItem}</span>
              </button>
            </div>

            {/* Search & Filter Toolbar */}
            {items.length > 0 && (
              <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs sm:gap-3 sm:p-3.5 md:flex-row md:items-center">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.adminSearchPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 ps-9 pe-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute end-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="grid flex-1 grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-flex sm:flex-none">
                    {(['all', 'visible', 'hidden'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setVisibilityFilter(status)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:px-3 ${
                          visibilityFilter === status
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {status === 'all'
                          ? t.filterAll
                          : status === 'visible'
                            ? t.filterVisible
                            : t.filterHidden}
                      </button>
                    ))}
                  </div>

                  {categories.length > 0 && (
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none sm:w-auto"
                    >
                      <option value="__all__">{t.allCategories}</option>
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            )}

            {/* Loading */}
            {dataLoading && (
              <div className="py-12 text-center text-sm text-slate-500">{t.loading}</div>
            )}

            {/* Empty items */}
            {!dataLoading && items.length === 0 && (
              <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <PackagePlus className="h-7 w-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">{t.noItemsYetTitle}</h2>
                <p className="mt-1 max-w-sm text-sm text-slate-500">{t.noItemsYetDesc}</p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t.addItem}</span>
                </button>
              </div>
            )}

            {/* No filter matches */}
            {!dataLoading && items.length > 0 && filteredItems.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  {t.noSearchResultsTitle}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setVisibilityFilter('all');
                    setCategoryFilter('__all__');
                  }}
                  className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  {t.clearFilters}
                </button>
              </div>
            )}

            {/* Items List */}
            {!dataLoading && filteredItems.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 sm:gap-3.5 md:grid-cols-2">
                {filteredItems.map((item) => {
                  const itemPrice = formatPrice(
                    item.pricePerItem,
                    settings,
                    item.itemCurrency || item.currency
                  );
                  const boxPrice = formatPrice(
                    item.pricePerBox,
                    settings,
                    item.boxCurrency || item.currency
                  );

                  return (
                    <div
                      key={item.id}
                      className={`flex gap-2.5 rounded-2xl border bg-white p-2.5 shadow-2xs transition sm:gap-3.5 sm:p-3.5 ${
                        item.isVisible
                          ? 'border-slate-200/90'
                          : 'border-slate-200/70 bg-slate-50/70 opacity-75'
                      }`}
                    >
                      {/* Thumbnail */}
                      <div className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100 sm:h-24 sm:w-24">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name || t.untitledItem}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
                            <ImageOff className="h-5 w-5" />
                            <span className="text-[10px] font-semibold">
                              {t.noPicture}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Details */}
                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                item.isVisible
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                                  : 'bg-slate-200/80 text-slate-600'
                              }`}
                            >
                              {item.isVisible ? t.visible : t.hidden}
                            </span>
                            {item.category && (
                              <span className="truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                {item.category}
                              </span>
                            )}
                            {formatBoxCapacity(item.capacity, settings, lang) && (
                              <span className="inline-flex items-center gap-1 truncate rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-sky-200/70">
                                <Layers className="h-2.5 w-2.5 shrink-0" />
                                <span>{formatBoxCapacity(item.capacity, settings, lang)}</span>
                              </span>
                            )}
                          </div>

                          <h3
                            className={`mt-1 truncate text-sm font-bold ${
                              item.name ? 'text-slate-900' : 'italic text-slate-400'
                            }`}
                          >
                            {item.name || t.untitledItem}
                          </h3>

                          {item.description && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          {/* Prices */}
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {itemPrice && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 font-bold text-slate-800">
                                <Tag className="h-3 w-3 text-emerald-600" />
                                <span className="font-medium text-slate-500">
                                  {t.pricePerItem}:
                                </span>
                                <span dir="ltr">{itemPrice}</span>
                              </span>
                            )}
                            {boxPrice && (
                              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 font-bold text-emerald-900">
                                <Package className="h-3 w-3 text-emerald-700" />
                                <span className="font-medium text-emerald-700">
                                  {t.pricePerBox}:
                                </span>
                                <span dir="ltr">{boxPrice}</span>
                              </span>
                            )}
                          </div>

                          {/* Row Actions */}
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleVisibility(item)}
                              title={item.isVisible ? t.hideItem : t.showItem}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                            >
                              {item.isVisible ? (
                                <Eye className="h-4 w-4 text-emerald-600" />
                              ) : (
                                <EyeOff className="h-4 w-4 text-slate-400" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title={t.edit}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingItem(item)}
                              title={t.delete}
                              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ORDERS TAB */}
        {activeTab === 'orders' && (
          <div className="space-y-4 sm:space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="grid flex-1 grid-cols-3 rounded-xl bg-white p-1 shadow-2xs ring-1 ring-slate-200/80 sm:inline-flex sm:flex-none">
                {(['all', 'new', 'completed'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setOrdersFilter(status)}
                    className={`truncate rounded-lg px-2 py-1.5 text-[11px] font-semibold transition sm:px-3.5 sm:text-xs ${
                      ordersFilter === status
                        ? 'bg-slate-900 text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {status === 'all'
                      ? `${t.ordersFilterAll} (${orders.length})`
                      : status === 'new'
                        ? `${t.ordersFilterNew} (${newOrdersCount})`
                        : `${t.ordersFilterCompleted} (${orders.length - newOrdersCount})`}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={ordersRefreshing}
                onClick={refreshOrders}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${ordersRefreshing ? 'animate-spin' : ''}`}
                />
                <span>{t.refreshOrders}</span>
              </button>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <ClipboardList className="h-7 w-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {t.noOrdersYetTitle}
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {t.noOrdersYetDesc}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredOrders.map((order) => {
                  const totalsSummary = calculateOrderTotals(order.items, settings);
                  const phoneHref = order.customerPhone
                    ? buildTelUrl(order.customerPhone)
                    : null;
                  const waHref = order.customerPhone
                    ? buildWhatsappUrl(order.customerPhone)
                    : null;

                  return (
                    <div
                      key={order.id}
                      className={`overflow-hidden rounded-2xl border bg-white p-3.5 shadow-2xs sm:p-5 ${
                        order.status === 'new'
                          ? 'border-emerald-200/90'
                          : 'border-slate-200/80 opacity-85'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-400">
                              #{order.id}
                            </span>
                            <h3 className="text-base font-extrabold text-slate-900">
                              {order.customerName}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                order.status === 'new'
                                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {order.status === 'new' ? (
                                <Clock className="h-3 w-3" />
                              ) : (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              <span>
                                {order.status === 'new'
                                  ? t.orderStatusNew
                                  : t.orderStatusCompleted}
                              </span>
                            </span>
                            {order.updatedAt &&
                              Math.abs(
                                new Date(order.updatedAt).getTime() -
                                  new Date(order.createdAt).getTime()
                              ) > 5000 && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                                  {t.orderEditedBadge}
                                </span>
                              )}
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span dir="ltr">
                              {new Date(order.createdAt).toLocaleString()}
                            </span>
                            {order.customerPhone && (
                              <span dir="ltr" className="font-semibold text-slate-700">
                                {order.customerPhone}
                              </span>
                            )}
                            {phoneHref && (
                              <a
                                href={phoneHref}
                                className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-emerald-700"
                              >
                                <Phone className="h-3 w-3" />
                                <span>{t.callUs}</span>
                              </a>
                            )}
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:text-emerald-800"
                              >
                                <MessageCircle className="h-3 w-3" />
                                <span>{t.whatsappOrder}</span>
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleOrderStatus(order)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                              order.status === 'new'
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>
                              {order.status === 'new' ? t.markCompleted : t.markAsNew}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingOrder(order)}
                            title={t.delete}
                            className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {order.customerNote && (
                        <div className="mt-3 rounded-xl bg-amber-50/70 px-3.5 py-2 text-xs text-amber-900 ring-1 ring-amber-200/70">
                          {order.customerNote}
                        </div>
                      )}

                      <div className="mt-3 divide-y divide-slate-100">
                        {order.items.map((line, idx) => {
                          const qtyLabel = formatOrderQty(
                            line.boxQty,
                            line.itemQty,
                            settings,
                            lang
                          );
                          const formattedSub = formatLineSubtotalText(line, settings);
                          const capText = formatBoxCapacity(line.capacity, settings, lang);

                          return (
                            <div
                              key={`${line.itemId}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900">
                                  {line.name || `#${line.itemId}`}
                                </span>
                                {capText && (
                                  <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 ring-1 ring-sky-200/70">
                                    {capText}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-3 text-xs">
                                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-900">
                                  {qtyLabel}
                                </span>
                                {formattedSub && (
                                  <span
                                    dir="ltr"
                                    className="font-extrabold text-slate-900"
                                  >
                                    {formattedSub}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {hasAnyOrderTotal(totalsSummary) && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                            {t.estimatedTotal}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {totalsSummary.equivalentTotals.map((tot, idx) => (
                              <span
                                key={`eq-${tot.currency}`}
                                className="inline-flex items-center gap-1.5"
                              >
                                {idx > 0 && (
                                  <span className="text-xs font-bold text-slate-400">,</span>
                                )}
                                <span
                                  dir="ltr"
                                  className="rounded-xl bg-slate-900 px-3 py-1 text-sm font-extrabold text-white"
                                >
                                  {tot.formatted}
                                </span>
                              </span>
                            ))}
                            {totalsSummary.unconvertedTotals.map((tot, idx) => (
                              <span
                                key={`unc-${tot.currency}`}
                                className="inline-flex items-center gap-1.5"
                              >
                                {(totalsSummary.equivalentTotals.length > 0 || idx > 0) && (
                                  <span className="text-xs font-bold text-slate-500">+</span>
                                )}
                                <span
                                  dir="ltr"
                                  className="rounded-xl bg-emerald-700 px-3 py-1 text-sm font-extrabold text-white"
                                >
                                  {tot.formatted}
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STORE & ACCOUNT SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            {/* Store Link Banner */}
            {storeSlug && (
              <div className="flex flex-col gap-3 overflow-hidden rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <Link2 className="h-4 w-4 shrink-0" />
                    <span>{t.yourStoreLinkLabel}</span>
                  </div>
                  <p
                    dir="ltr"
                    className="mt-0.5 break-all text-start font-mono text-xs font-semibold text-emerald-950 sm:truncate sm:text-sm"
                  >
                    {clientCatalogUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyClientLink}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t.copyLink}</span>
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-12">
              {/* Store Settings Card */}
              <form
                onSubmit={handleSaveSettings}
                className="min-w-0 space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:space-y-5 sm:rounded-3xl sm:p-6 lg:col-span-7"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Store className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">
                      {t.storeSettingsTitle}
                    </h2>
                    <p className="text-xs text-slate-500">{t.storeSettingsDesc}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.storeNameEn}
                    </label>
                    <input
                      type="text"
                      value={settingsForm.storeName}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, storeName: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.storeNameAr}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={settingsForm.storeNameAr}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, storeNameAr: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.storeSubtitleEn}
                    </label>
                    <input
                      type="text"
                      value={settingsForm.storeSubtitle}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, storeSubtitle: e.target.value }))
                      }
                      placeholder={t.storeSubtitlePlaceholder}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.storeSubtitleAr}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={settingsForm.storeSubtitleAr}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, storeSubtitleAr: e.target.value }))
                      }
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.currencySymbol}
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={16}
                      value={settingsForm.currencySymbol}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, currencySymbol: e.target.value }))
                      }
                      placeholder="$"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.currencyPosition}
                    </label>
                    <select
                      value={settingsForm.currencyPosition}
                      onChange={(e) =>
                        setSettingsForm((s) => ({
                          ...s,
                          currencyPosition:
                            e.target.value === 'after' ? 'after' : 'before',
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="before">{t.currencyBefore}</option>
                      <option value="after">{t.currencyAfter}</option>
                    </select>
                  </div>

                  {/* Currency Exchange Rates */}
                  <div className="sm:col-span-2 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
                          <ArrowLeftRight className="h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{t.exchangeRatesTitle}</span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {t.exchangeRatesDesc(settingsForm.currencySymbol || '$')}
                        </p>
                      </div>
                    </div>

                    {rateDrafts.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-slate-200 bg-white/80 px-3 py-2.5 text-xs text-slate-500">
                        {t.noExchangeRatesYet}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {rateDrafts.map((draft) => (
                          <div
                            key={draft.id}
                            dir="ltr"
                            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 sm:flex-nowrap"
                          >
                            <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-extrabold text-slate-700">
                              1 {settingsForm.currencySymbol || '$'} =
                            </span>
                            <input
                              type="number"
                              inputMode="decimal"
                              step="any"
                              min="0"
                              value={draft.rate}
                              onChange={(e) =>
                                setRateDrafts((prev) =>
                                  prev.map((r) =>
                                    r.id === draft.id ? { ...r, rate: e.target.value } : r
                                  )
                                )
                              }
                              placeholder={t.exchangeRateValuePlaceholder}
                              className="min-w-0 flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                            />
                            <input
                              type="text"
                              maxLength={16}
                              value={draft.currency}
                              onChange={(e) =>
                                setRateDrafts((prev) =>
                                  prev.map((r) =>
                                    r.id === draft.id
                                      ? { ...r, currency: e.target.value }
                                      : r
                                  )
                                )
                              }
                              placeholder={t.exchangeRateCurrencyPlaceholder}
                              className="w-24 shrink-0 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setRateDrafts((prev) =>
                                  prev.filter((r) => r.id !== draft.id)
                                )
                              }
                              className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              aria-label={t.delete}
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddRateDraft('')}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{t.addExchangeRate}</span>
                      </button>

                      {['LBP', 'ل.ل', 'EUR'].map((code) => {
                        const baseUpper = (settingsForm.currencySymbol || '$')
                          .trim()
                          .toUpperCase();
                        const alreadyExists =
                          code.toUpperCase() === baseUpper ||
                          rateDrafts.some(
                            (r) => r.currency.trim().toUpperCase() === code.toUpperCase()
                          );
                        if (alreadyExists) return null;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => handleAddRateDraft(code)}
                            className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            {t.quickAddRate(code)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.whatsappNumber}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={settingsForm.whatsappNumber}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, whatsappNumber: e.target.value }))
                      }
                      placeholder={t.whatsappPlaceholder}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <p className="mt-1 text-[11px] text-slate-400">{t.whatsappHint}</p>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.phoneNumber}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={settingsForm.phoneNumber}
                      onChange={(e) =>
                        setSettingsForm((s) => ({ ...s, phoneNumber: e.target.value }))
                      }
                      placeholder={t.phonePlaceholder}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.defaultLanguage}
                    </label>
                    <select
                      value={settingsForm.defaultLanguage}
                      onChange={(e) =>
                        setSettingsForm((s) => ({
                          ...s,
                          defaultLanguage: e.target.value === 'ar' ? 'ar' : 'en',
                        }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="en">{t.langEnglish}</option>
                      <option value="ar">{t.langArabic}</option>
                    </select>
                  </div>

                  {/* Client Order Selection & Unit Labels */}
                  <div className="sm:col-span-2 space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <label className="flex cursor-pointer items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-800">
                          {t.enableOrdersLabel}
                        </div>
                        <div className="text-xs text-slate-500">
                          {t.enableOrdersDesc}
                        </div>
                      </div>
                      <div className="relative inline-flex shrink-0 items-center">
                        <input
                          type="checkbox"
                          checked={settingsForm.enableOrders !== false}
                          onChange={(e) =>
                            setSettingsForm((s) => ({
                              ...s,
                              enableOrders: e.target.checked,
                            }))
                          }
                          className="peer sr-only"
                        />
                        <div className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-emerald-600" />
                        <div className="pointer-events-none absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5" />
                      </div>
                    </label>

                    {settingsForm.enableOrders !== false && (
                      <div className="grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            {t.boxUnitLabelEn}
                          </label>
                          <input
                            type="text"
                            maxLength={32}
                            value={settingsForm.boxUnitLabel ?? 'Box'}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                boxUnitLabel: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            {t.boxUnitLabelAr}
                          </label>
                          <input
                            type="text"
                            dir="rtl"
                            maxLength={32}
                            value={settingsForm.boxUnitLabelAr ?? 'صندوق'}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                boxUnitLabelAr: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            {t.itemUnitLabelEn}
                          </label>
                          <input
                            type="text"
                            maxLength={32}
                            value={settingsForm.itemUnitLabel ?? 'Pcs'}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                itemUnitLabel: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-slate-700">
                            {t.itemUnitLabelAr}
                          </label>
                          <input
                            type="text"
                            dir="rtl"
                            maxLength={32}
                            value={settingsForm.itemUnitLabelAr ?? 'حبة'}
                            onChange={(e) =>
                              setSettingsForm((s) => ({
                                ...s,
                                itemUnitLabelAr: e.target.value,
                              }))
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={settingsSaving}
                    className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {settingsSaving ? t.saving : t.saveStoreSettings}
                  </button>
                </div>
              </form>

              {/* Store Owner Account & Security Card */}
              <form
                onSubmit={handleSaveCredentials}
                className="flex min-w-0 flex-col justify-between space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs sm:space-y-5 sm:rounded-3xl sm:p-6 lg:col-span-5"
              >
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900">
                        {t.accountSecurityTitle}
                      </h2>
                      <p className="text-xs text-slate-500">{t.accountSecurityDesc}</p>
                    </div>
                  </div>

                  {credError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                      {credError}
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.newAccountName}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={50}
                      value={credUsername}
                      onChange={(e) => setCredUsername(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.currentPassword}
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={credCurrentPassword}
                      onChange={(e) => setCredCurrentPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {t.newPassword}
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={credNewPassword}
                      onChange={(e) => setCredNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <p className="mt-1 text-[11px] text-slate-400">{t.newPasswordHint}</p>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={credSaving}
                    className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50"
                  >
                    {credSaving ? t.saving : t.updateCredentials}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>

      <footer className="mt-8 border-t border-slate-200/70 bg-white/70">
        <BrandLogoLink />
      </footer>

      <ItemFormModal
        open={itemModalOpen}
        editingItem={editingItem}
        categories={categories}
        settings={settings}
        saving={itemSaving}
        error={itemFormError}
        onSubmit={handleSaveItem}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
      />

      <ConfirmModal
        open={Boolean(deletingItem)}
        title={t.deleteConfirmTitle}
        description={t.deleteConfirmDesc}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingItem(null)}
      />

      <ConfirmModal
        open={Boolean(deletingOrder)}
        title={t.deleteOrderConfirmTitle}
        description={t.deleteOrderConfirmDesc}
        loading={deleteOrderLoading}
        onConfirm={handleConfirmDeleteOrder}
        onCancel={() => setDeletingOrder(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
