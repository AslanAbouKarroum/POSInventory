import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  ImageOff,
  KeyRound,
  Lock,
  LogOut,
  Package,
  PackagePlus,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api } from '../lib/api';
import { formatPrice } from '../lib/format';
import { LanguageToggle } from '../components/LanguageToggle';
import { ItemFormModal } from '../components/ItemFormModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { Toast, type ToastMessage } from '../components/Toast';
import type { AdminItem, AdminUser, StoreSettings } from '../types';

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

type AdminTab = 'items' | 'settings';
type VisibilityFilter = 'all' | 'visible' | 'hidden';

export function AdminPage({ onNavigateCatalog }: { onNavigateCatalog: () => void }) {
  const { t } = useLanguage();

  // Auth state
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [admin, setAdmin] = useState<AdminUser | null>(null);

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard data state
  const [activeTab, setActiveTab] = useState<AdminTab>('items');
  const [items, setItems] = useState<AdminItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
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
      const [itemsRes, settingsRes] = await Promise.all([
        api.getAdminItems(),
        api.getSettings(),
      ]);
      setItems(itemsRes.items);
      setCategories(itemsRes.categories);
      setSettings(settingsRes.settings);
      setSettingsForm(settingsRes.settings);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setDataLoading(false);
    }
  }, [showToast, t.errorGeneric]);

  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        if (res.authenticated && res.admin) {
          setAdmin(res.admin);
          setCredUsername(res.admin.username);
        }
      })
      .catch(() => {
        // Not logged in
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (admin) {
      loadDashboardData();
    }
  }, [admin, loadDashboardData]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await api.login(loginUsername, loginPassword);
      setAdmin(res.admin);
      setCredUsername(res.admin.username);
      setLoginPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setAdmin(null);
      setItems([]);
      setActiveTab('items');
    }
  };

  const handleCopyClientLink = async () => {
    const catalogUrl = `${window.location.origin}/`;
    try {
      await navigator.clipboard.writeText(catalogUrl);
      showToast(t.linkCopied);
    } catch {
      // Fallback copy prompt
      window.prompt(t.copyLink, catalogUrl);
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
      // Refresh categories smoothly from current items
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

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSettingsSaving(true);
    try {
      const res = await api.updateSettings(settingsForm);
      setSettings(res.settings);
      setSettingsForm(res.settings);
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

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (visibilityFilter === 'visible' && !item.isVisible) return false;
      if (visibilityFilter === 'hidden' && item.isVisible) return false;
      if (categoryFilter !== '__all__' && item.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = [item.name, item.description, item.category]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [items, searchQuery, visibilityFilter, categoryFilter]);

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-500">{t.loading}</div>
      </div>
    );
  }

  // Login screen
  if (!admin) {
    return (
      <div className="flex min-h-screen flex-col bg-slate-50">
        <div className="flex items-center justify-between px-4 py-4 sm:px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateCatalog();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-emerald-700"
          >
            <Store className="h-4 w-4" />
            <span>{t.backToCatalog}</span>
          </a>
          <LanguageToggle />
        </div>

        <div className="flex flex-1 items-center justify-center px-4 py-8">
          <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-200/50 sm:p-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
                <Lock className="h-6 w-6" />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                {t.adminPortal}
              </span>
              <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
                {t.adminLoginTitle}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">{t.adminLoginSubtitle}</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {loginError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {loginError}
                </div>
              )}

              <div>
                <label
                  htmlFor="login-username"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {t.accountName}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder={t.accountNamePlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  {t.password}
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={t.passwordPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 ps-10 pe-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    tabIndex={-1}
                  >
                    {showLoginPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="mt-2 w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-50"
              >
                {loginLoading ? t.signingIn : t.signIn}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated Admin Dashboard
  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-slate-900 sm:text-lg">
                {t.dashboardTitle}
              </h1>
              <p className="text-xs text-slate-500">@{admin.username}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyClientLink}
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t.copyLink}</span>
            </button>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.openCatalog}</span>
            </a>

            <LanguageToggle compact />

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              title={t.signOut}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-6xl items-center gap-1 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition ${
              activeTab === 'items'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Package className="h-4 w-4" />
            <span>{t.tabItems}</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
              {stats.total}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-bold transition ${
              activeTab === 'settings'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Settings className="h-4 w-4" />
            <span>{t.tabSettings}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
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
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="grid grid-cols-3 gap-2.5 sm:flex sm:items-center sm:gap-3">
                <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t.statTotal}
                  </div>
                  <div className="text-lg font-extrabold text-slate-900">
                    {stats.total}
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-4 py-2.5 shadow-2xs">
                  <div className="text-[11px] font-semibold text-emerald-700">
                    {t.statVisible}
                  </div>
                  <div className="text-lg font-extrabold text-emerald-900">
                    {stats.visible}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-2xs">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t.statHidden}
                  </div>
                  <div className="text-lg font-extrabold text-slate-600">
                    {stats.hidden}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
              >
                <Plus className="h-4 w-4" />
                <span>{t.addItem}</span>
              </button>
            </div>

            {/* Search & Filter Toolbar */}
            {items.length > 0 && (
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs md:flex-row md:items-center">
                <div className="relative flex-1">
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
                  <div className="inline-flex rounded-xl bg-slate-100 p-1">
                    {(['all', 'visible', 'hidden'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setVisibilityFilter(status)}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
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
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-emerald-500 focus:outline-none"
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
              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {filteredItems.map((item) => {
                  const itemPrice = formatPrice(item.pricePerItem, settings);
                  const boxPrice = formatPrice(item.pricePerBox, settings);

                  return (
                    <div
                      key={item.id}
                      className={`flex gap-3.5 rounded-2xl border bg-white p-3.5 shadow-2xs transition ${
                        item.isVisible
                          ? 'border-slate-200/90'
                          : 'border-slate-200/70 bg-slate-50/70 opacity-75'
                      }`}
                    >
                      {/* Thumbnail */}
                      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-100">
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

        {/* STORE & ACCOUNT SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Store Settings Card */}
            <form
              onSubmit={handleSaveSettings}
              className="space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs lg:col-span-7"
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
                        currencyPosition: e.target.value === 'after' ? 'after' : 'before',
                      }))
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="before">{t.currencyBefore}</option>
                    <option value="after">{t.currencyAfter}</option>
                  </select>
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

            {/* Admin Account & Security Card */}
            <form
              onSubmit={handleSaveCredentials}
              className="flex flex-col justify-between space-y-5 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs lg:col-span-5"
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
        )}
      </main>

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

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
