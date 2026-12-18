import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Link2, User, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { StoreUpsertPayload } from '../lib/api';
import type { Language, ManagedStore } from '../types';

interface StoreFormModalProps {
  open: boolean;
  editingStore: ManagedStore | null;
  saving: boolean;
  error: string | null;
  onSubmit: (payload: StoreUpsertPayload) => void;
  onClose: () => void;
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function StoreFormModal({
  open,
  editingStore,
  saving,
  error,
  onSubmit,
  onClose,
}: StoreFormModalProps) {
  const { t } = useLanguage();

  const [storeName, setStoreName] = useState('');
  const [storeNameAr, setStoreNameAr] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  const [ownerUsername, setOwnerUsername] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [currencyPosition, setCurrencyPosition] = useState<'before' | 'after'>('before');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState<Language>('en');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (editingStore) {
      setStoreName(editingStore.storeName);
      setStoreNameAr(editingStore.storeNameAr);
      setSlug(editingStore.slug);
      setSlugManuallyEdited(true);
      setOwnerUsername(editingStore.owner?.username ?? '');
      setOwnerPassword('');
      setCurrencySymbol(editingStore.currencySymbol || '$');
      setCurrencyPosition(editingStore.currencyPosition || 'before');
      setWhatsappNumber(editingStore.whatsappNumber || '');
      setPhoneNumber(editingStore.phoneNumber || '');
      setDefaultLanguage(editingStore.defaultLanguage || 'en');
      setIsActive(editingStore.isActive);
    } else {
      setStoreName('');
      setStoreNameAr('');
      setSlug('');
      setSlugManuallyEdited(false);
      setOwnerUsername('');
      setOwnerPassword('');
      setCurrencySymbol('$');
      setCurrencyPosition('before');
      setWhatsappNumber('');
      setPhoneNumber('');
      setDefaultLanguage('en');
      setIsActive(true);
    }
    setShowPassword(false);
  }, [open, editingStore]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const isCreating = !editingStore;
  const needsOwnerCredentials = isCreating || !editingStore.owner;
  const previewSlug = slugify(slug || storeName) || 'store-slug';

  const handleStoreNameChange = (val: string) => {
    setStoreName(val);
    if (!slugManuallyEdited) {
      setSlug(slugify(val));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({
      storeName: storeName.trim(),
      storeNameAr: storeNameAr.trim() || storeName.trim(),
      slug: slugify(slug || storeName),
      ownerUsername: ownerUsername.trim(),
      ownerPassword,
      currencySymbol: currencySymbol.trim() || '$',
      currencyPosition,
      whatsappNumber: whatsappNumber.trim(),
      phoneNumber: phoneNumber.trim(),
      defaultLanguage,
      isActive,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={() => !saving && onClose()}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              {isCreating ? t.createStoreModalTitle : t.editStoreModalTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.storeModalHint}</p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
          <div className="space-y-3.5 px-4 py-4 sm:space-y-4 sm:px-6 sm:py-5">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {/* Store Names */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t.storeNameEn} *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={storeName}
                  onChange={(e) => handleStoreNameChange(e.target.value)}
                  placeholder="e.g., Ahmed Market"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    {t.storeNameAr}
                  </label>
                  <span className="text-[11px] text-slate-400">{t.optional}</span>
                </div>
                <input
                  type="text"
                  dir="rtl"
                  maxLength={120}
                  value={storeNameAr}
                  onChange={(e) => setStoreNameAr(e.target.value)}
                  placeholder="مثال: سوبرماركت أحمد"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            {/* URL Slug + Live Preview */}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {t.fieldSlug} *
              </label>
              <input
                type="text"
                dir="ltr"
                required
                maxLength={60}
                value={slug}
                onChange={(e) => {
                  setSlugManuallyEdited(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                }}
                placeholder={t.fieldSlugPlaceholder}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 text-[11px] text-slate-600">
                <Link2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span className="font-medium text-slate-500">{t.slugPreviewLabel}:</span>
                <span dir="ltr" className="break-all font-mono font-semibold text-emerald-700">
                  {window.location.origin}/s/{previewSlug}
                </span>
              </div>
            </div>

            {/* Owner Login Credentials Section */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <User className="h-4 w-4 text-emerald-600" />
                <span>{t.ownerAccountSection}</span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.fieldOwnerUsername} {needsOwnerCredentials ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required={isCreating}
                    minLength={3}
                    maxLength={50}
                    value={ownerUsername}
                    onChange={(e) => setOwnerUsername(e.target.value)}
                    placeholder={t.fieldOwnerUsernamePlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isCreating ? `${t.fieldOwnerPassword} *` : t.fieldOwnerPasswordNew}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      required={isCreating}
                      minLength={ownerPassword ? 6 : undefined}
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full rounded-xl border border-slate-200 bg-white py-2.5 ps-3.5 pe-9 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500">
                {isCreating ? t.ownerPasswordCreateHint : t.ownerPasswordEditHint}
              </p>
            </div>

            {/* Currency & Default Language */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t.currencySymbol}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={16}
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  placeholder="$"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t.currencyPosition}
                </label>
                <select
                  value={currencyPosition}
                  onChange={(e) =>
                    setCurrencyPosition(e.target.value === 'after' ? 'after' : 'before')
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="before">{t.currencyBefore}</option>
                  <option value="after">{t.currencyAfter}</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {t.defaultLanguage}
                </label>
                <select
                  value={defaultLanguage}
                  onChange={(e) =>
                    setDefaultLanguage(e.target.value === 'ar' ? 'ar' : 'en')
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
                >
                  <option value="en">{t.langEnglish}</option>
                  <option value="ar">{t.langArabic}</option>
                </select>
              </div>
            </div>

            {/* Contact Numbers */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    {t.whatsappNumber}
                  </label>
                  <span className="text-[11px] text-slate-400">{t.optional}</span>
                </div>
                <input
                  type="tel"
                  dir="ltr"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder={t.whatsappPlaceholder}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    {t.phoneNumber}
                  </label>
                  <span className="text-[11px] text-slate-400">{t.optional}</span>
                </div>
                <input
                  type="tel"
                  dir="ltr"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder={t.phonePlaceholder}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Active toggle on Edit */}
            {!isCreating && (
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
                <div>
                  <div className="text-sm font-semibold text-slate-800">
                    {t.storeActiveToggle}
                  </div>
                  <div className="text-xs text-slate-500">{t.storeActiveToggleDesc}</div>
                </div>
                <div className="relative inline-flex shrink-0 items-center">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-emerald-600" />
                  <div className="pointer-events-none absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5" />
                </div>
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 sm:px-6 sm:py-4">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving ? t.saving : isCreating ? t.createStoreBtn : t.saveChangesBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
