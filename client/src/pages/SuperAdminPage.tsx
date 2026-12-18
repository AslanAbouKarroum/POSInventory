import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Copy,
  Edit3,
  ExternalLink,
  LogOut,
  Package,
  Plus,
  Power,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { api, type StoreUpsertPayload } from '../lib/api';
import { LanguageToggle } from '../components/LanguageToggle';
import { BrandLogoLink } from '../components/BrandLogoLink';
import { StoreFormModal } from '../components/StoreFormModal';
import { ConfirmModal } from '../components/ConfirmModal';
import { Toast, type ToastMessage } from '../components/Toast';
import type { AdminUser, ManagedStore, PlatformStats } from '../types';

type SuperTab = 'stores' | 'security';
type StatusFilter = 'all' | 'active' | 'suspended';

const EMPTY_STATS: PlatformStats = {
  totalStores: 0,
  activeStores: 0,
  inactiveStores: 0,
  totalItems: 0,
};

export function SuperAdminPage({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { lang, t } = useLanguage();

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [admin, setAdmin] = useState<AdminUser | null>(null);

  const [activeTab, setActiveTab] = useState<SuperTab>('stores');
  const [stores, setStores] = useState<ManagedStore[]>([]);
  const [stats, setStats] = useState<PlatformStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Create / Edit store modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState<ManagedStore | null>(null);
  const [modalSaving, setModalSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete store modal
  const [deletingStore, setDeletingStore] = useState<ManagedStore | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Super Admin credentials form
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
    document.title = `${t.superAdminTitle} — ${t.appTitle}`;
  }, [t.superAdminTitle, t.appTitle]);

  const loadStores = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSuperAdminStores();
      setStores(res.stores);
      setStats(res.stats);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast, t.errorGeneric]);

  useEffect(() => {
    api
      .getMe()
      .then((res) => {
        if (!res.authenticated || !res.admin) {
          onNavigate('/');
          return;
        }
        if (res.admin.role !== 'super_admin') {
          onNavigate('/admin');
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
      loadStores();
    }
  }, [admin, loadStores]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      onNavigate('/');
    }
  };

  const handleCopyStoreLink = async (slug: string) => {
    const url = `${window.location.origin}/s/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.linkCopied);
    } catch {
      window.prompt(t.copyLink, url);
    }
  };

  const openCreateModal = () => {
    setEditingStore(null);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (store: ManagedStore) => {
    setEditingStore(store);
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveStore = async (payload: StoreUpsertPayload) => {
    setModalSaving(true);
    setModalError(null);
    try {
      if (editingStore) {
        await api.updateStore(editingStore.id, payload);
        showToast(t.storeUpdatedToast);
      } else {
        await api.createStore(payload);
        showToast(t.storeCreatedToast);
      }
      setModalOpen(false);
      setEditingStore(null);
      await loadStores();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setModalSaving(false);
    }
  };

  const handleToggleStatus = async (store: ManagedStore) => {
    const nextActive = !store.isActive;
    try {
      await api.toggleStoreStatus(store.id, nextActive);
      showToast(nextActive ? t.storeActivatedToast : t.storeSuspendedToast);
      await loadStores();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingStore) return;
    setDeleteLoading(true);
    try {
      await api.deleteStore(deletingStore.id);
      setDeletingStore(null);
      showToast(t.storeDeletedToast);
      await loadStores();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t.errorGeneric, 'error');
    } finally {
      setDeleteLoading(false);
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

  const filteredStores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stores.filter((store) => {
      if (statusFilter === 'active' && !store.isActive) return false;
      if (statusFilter === 'suspended' && store.isActive) return false;
      if (!q) return true;
      const haystack = [
        store.storeName,
        store.storeNameAr,
        store.slug,
        store.owner?.username,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [stores, searchQuery, statusFilter]);

  if (checkingAuth || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-500">{t.loading}</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs sm:h-10 sm:w-10 sm:rounded-xl">
              <ShieldCheck className="h-4 w-4 text-emerald-400 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-extrabold text-slate-900 sm:text-lg">
                {t.superAdminTitle}
              </h1>
              <p className="truncate text-[11px] text-slate-500 sm:text-xs">
                @{admin.username} · {t.superAdminSubtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageToggle compact />
            <button
              type="button"
              onClick={handleLogout}
              title={t.signOut}
              aria-label={t.signOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white p-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:px-3 sm:py-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto grid max-w-6xl grid-cols-2 px-2 sm:flex sm:items-center sm:gap-1 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('stores')}
            className={`inline-flex min-w-0 items-center justify-center gap-1.5 border-b-2 px-2 py-2 text-xs font-bold transition sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
              activeTab === 'stores'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Store className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="truncate">{t.tabStores}</span>
            <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 sm:px-2 sm:text-[11px]">
              {stats.totalStores}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`inline-flex min-w-0 items-center justify-center gap-1.5 border-b-2 px-2 py-2 text-xs font-bold transition sm:justify-start sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm ${
              activeTab === 'security'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
            <span className="truncate">{t.tabSecurity}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6">
        {admin.mustChangePassword && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />
              <span className="font-medium">{t.defaultPasswordWarning}</span>
            </div>
            {activeTab !== 'security' && (
              <button
                type="button"
                onClick={() => setActiveTab('security')}
                className="rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-amber-700"
              >
                {t.goToSettings}
              </button>
            )}
          </div>
        )}

        {/* STORES TAB */}
        {activeTab === 'stores' && (
          <div className="space-y-5">
            {/* Stats + Create Store Button */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-2xs sm:rounded-2xl sm:px-4 sm:py-2.5">
                  <div className="truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                    {t.statTotalStores}
                  </div>
                  <div className="text-base font-extrabold text-slate-900 sm:text-lg">
                    {stats.totalStores}
                  </div>
                </div>
                <div className="min-w-0 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-2 shadow-2xs sm:rounded-2xl sm:px-4 sm:py-2.5">
                  <div className="truncate text-[10px] font-semibold text-emerald-700 sm:text-[11px]">
                    {t.statActiveStores}
                  </div>
                  <div className="text-base font-extrabold text-emerald-900 sm:text-lg">
                    {stats.activeStores}
                  </div>
                </div>
                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-2xs sm:rounded-2xl sm:px-4 sm:py-2.5">
                  <div className="truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                    {t.statSuspendedStores}
                  </div>
                  <div className="text-base font-extrabold text-slate-600 sm:text-lg">
                    {stats.inactiveStores}
                  </div>
                </div>
                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-3 py-2 shadow-2xs sm:rounded-2xl sm:px-4 sm:py-2.5">
                  <div className="truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                    {t.statPlatformItems}
                  </div>
                  <div className="text-base font-extrabold text-slate-900 sm:text-lg">
                    {stats.totalItems}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99] sm:rounded-2xl sm:px-5 sm:py-3"
              >
                <Plus className="h-4 w-4" />
                <span>{t.createStore}</span>
              </button>
            </div>

            {/* Search & Filter */}
            {stores.length > 0 && (
              <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-2xs sm:flex-row sm:items-center sm:gap-3 sm:p-3.5">
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchStoresPlaceholder}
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

                <div className="grid grid-cols-3 rounded-xl bg-slate-100 p-1 sm:inline-flex">
                  {(['all', 'active', 'suspended'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setStatusFilter(status)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition sm:px-3 ${
                        statusFilter === status
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status === 'all'
                        ? t.filterAll
                        : status === 'active'
                          ? t.filterActive
                          : t.filterSuspended}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="py-12 text-center text-sm text-slate-500">{t.loading}</div>
            )}

            {!loading && stores.length === 0 && (
              <div className="flex flex-col items-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <Store className="h-7 w-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {t.noStoresYetTitle}
                </h2>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {t.noStoresYetDesc}
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <Plus className="h-4 w-4" />
                  <span>{t.createStore}</span>
                </button>
              </div>
            )}

            {!loading && stores.length > 0 && filteredStores.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  {t.noSearchResultsTitle}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                  className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
                >
                  {t.clearFilters}
                </button>
              </div>
            )}

            {/* Stores Grid */}
            {!loading && filteredStores.length > 0 && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredStores.map((store) => {
                  const displayName =
                    lang === 'ar'
                      ? store.storeNameAr || store.storeName
                      : store.storeName;

                  return (
                    <div
                      key={store.id}
                      className={`flex min-w-0 flex-col justify-between gap-3.5 rounded-2xl border bg-white p-3.5 shadow-2xs transition sm:gap-4 sm:p-5 ${
                        store.isActive
                          ? 'border-slate-200/90'
                          : 'border-slate-200/70 bg-slate-50/70 opacity-80'
                      }`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-base font-extrabold text-slate-900">
                                {displayName}
                              </h3>
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                  store.isActive
                                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70'
                                }`}
                              >
                                {store.isActive ? t.active : t.suspended}
                              </span>
                            </div>
                            <p
                              dir="ltr"
                              className="mt-1 truncate text-start font-mono text-xs text-emerald-700"
                            >
                              /s/{store.slug}
                            </p>
                          </div>

                          <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                            {store.currencySymbol}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/80 px-2.5 py-1 font-medium">
                            <User className="h-3.5 w-3.5 text-slate-500" />
                            <span>
                              {t.ownerLabel}:{' '}
                              <strong className="text-slate-900">
                                {store.owner ? `@${store.owner.username}` : t.noOwnerAssigned}
                              </strong>
                            </span>
                          </span>

                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100/80 px-2.5 py-1 font-medium">
                            <Package className="h-3.5 w-3.5 text-emerald-600" />
                            <span>
                              {t.itemsSummary(store.visibleItemCount, store.itemCount)}
                            </span>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyStoreLink(store.slug)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>{t.copyLink}</span>
                          </button>

                          <a
                            href={`/s/${store.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            title={t.openCatalog}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(store)}
                            title={store.isActive ? t.suspendStore : t.activateStore}
                            className={`rounded-lg border p-1.5 transition ${
                              store.isActive
                                ? 'border-slate-200 bg-white text-emerald-600 hover:border-amber-200 hover:bg-amber-50 hover:text-amber-700'
                                : 'border-amber-200 bg-amber-50 text-amber-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700'
                            }`}
                          >
                            <Power className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditModal(store)}
                            title={t.edit}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeletingStore(store)}
                            title={t.delete}
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUPER ADMIN SECURITY TAB */}
        {activeTab === 'security' && (
          <form
            onSubmit={handleSaveCredentials}
            className="mx-auto max-w-lg space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-2xs"
          >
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
        )}
      </main>

      <footer className="mt-8 border-t border-slate-200/70 bg-white/70">
        <BrandLogoLink />
      </footer>

      <StoreFormModal
        open={modalOpen}
        editingStore={editingStore}
        saving={modalSaving}
        error={modalError}
        onSubmit={handleSaveStore}
        onClose={() => {
          setModalOpen(false);
          setEditingStore(null);
        }}
      />

      <ConfirmModal
        open={Boolean(deletingStore)}
        title={t.deleteStoreConfirmTitle}
        description={t.deleteStoreConfirmDesc}
        loading={deleteLoading}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingStore(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
