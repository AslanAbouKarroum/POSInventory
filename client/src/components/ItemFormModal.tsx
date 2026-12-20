import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Check, ChevronDown, ImagePlus, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { compressImageFile } from '../lib/image';
import type { AdminItem, StoreSettings } from '../types';

interface ItemFormModalProps {
  open: boolean;
  editingItem: AdminItem | null;
  categories: string[];
  settings: StoreSettings;
  saving: boolean;
  error: string | null;
  onSubmit: (formData: FormData) => void;
  onClose: () => void;
}

const BASE_CURRENCIES = ['$', 'LBP', 'ل.ل', 'EUR', 'SAR', 'AED'];

export function ItemFormModal({
  open,
  editingItem,
  categories,
  settings,
  saving,
  error,
  onSubmit,
  onClose,
}: ItemFormModalProps) {
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const categoryDropdownRef = useRef<HTMLDivElement | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [capacity, setCapacity] = useState('');
  const [itemCurrency, setItemCurrency] = useState(settings.currencySymbol || '$');
  const [boxCurrency, setBoxCurrency] = useState(settings.currencySymbol || '$');
  const [pricePerItem, setPricePerItem] = useState('');
  const [pricePerBox, setPricePerBox] = useState('');
  const [description, setDescription] = useState('');
  const [isVisible, setIsVisible] = useState(true);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [optimizing, setOptimizing] = useState(false);

  const currencyPresets = useMemo(() => {
    const storeDefault = (settings.currencySymbol || '$').trim();
    const rateCurrencies = Object.keys(settings.exchangeRates || {});
    const list = [
      ...(storeDefault ? [storeDefault] : []),
      ...rateCurrencies,
      ...BASE_CURRENCIES,
    ];
    return Array.from(new Set(list));
  }, [settings.currencySymbol, settings.exchangeRates]);

  useEffect(() => {
    if (!open) return;
    setName(editingItem?.name ?? '');
    setCategory(editingItem?.category ?? '');
    setCategoryDropdownOpen(false);
    setCapacity(editingItem?.capacity ?? '');
    const defaultCur = settings.currencySymbol || '$';
    setItemCurrency(editingItem?.itemCurrency || editingItem?.currency || defaultCur);
    setBoxCurrency(editingItem?.boxCurrency || editingItem?.currency || defaultCur);
    setPricePerItem(
      editingItem?.pricePerItem !== null && editingItem?.pricePerItem !== undefined
        ? String(editingItem.pricePerItem)
        : ''
    );
    setPricePerBox(
      editingItem?.pricePerBox !== null && editingItem?.pricePerBox !== undefined
        ? String(editingItem.pricePerBox)
        : ''
    );
    setDescription(editingItem?.description ?? '');
    setIsVisible(editingItem ? editingItem.isVisible : true);
    setSelectedFile(null);
    setPreviewUrl(editingItem?.imageUrl ?? null);
    setRemoveImage(false);
    setIsDragging(false);
    setOptimizing(false);
  }, [open, editingItem, settings.currencySymbol]);

  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  useEffect(() => {
    if (!categoryDropdownOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(e.target as Node)
      ) {
        setCategoryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [categoryDropdownOpen]);

  const filteredCategories = useMemo(() => {
    const q = category.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((cat) => cat.toLowerCase().includes(q));
  }, [categories, category]);

  const isExactExistingCategory = useMemo(() => {
    const q = category.trim().toLowerCase();
    if (!q) return true;
    return categories.some((cat) => cat.toLowerCase() === q);
  }, [categories, category]);

  if (!open) return null;

  const activeItemCurrency = itemCurrency.trim() || settings.currencySymbol || '$';
  const activeBoxCurrency = boxCurrency.trim() || settings.currencySymbol || '$';

  const handleFileSelected = async (file: File | null | undefined) => {
    if (!file) return;
    setOptimizing(true);
    try {
      const optimized = await compressImageFile(file);
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
      setSelectedFile(optimized);
      setPreviewUrl(URL.createObjectURL(optimized));
      setRemoveImage(false);
    } finally {
      setOptimizing(false);
    }
  };

  const handleRemoveImage = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setRemoveImage(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void handleFileSelected(file);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (optimizing) return;
    const formData = new FormData();
    formData.append('name', name);
    formData.append('category', category);
    formData.append('capacity', capacity);
    formData.append('itemCurrency', activeItemCurrency);
    formData.append('boxCurrency', activeBoxCurrency);
    formData.append('pricePerItem', pricePerItem);
    formData.append('pricePerBox', pricePerBox);
    formData.append('description', description);
    formData.append('isVisible', isVisible ? 'true' : 'false');
    if (selectedFile) {
      formData.append('image', selectedFile);
    } else if (removeImage) {
      formData.append('removeImage', 'true');
    }
    onSubmit(formData);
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
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              {editingItem ? t.editItemTitle : t.addItemTitle}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.itemFormHint}</p>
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

        {/* Form Body */}
        <form onSubmit={handleFormSubmit} className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto">
          <div className="space-y-3.5 px-4 py-4 sm:space-y-4 sm:px-6 sm:py-5">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {/* Picture Uploader */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  {t.fieldPicture}
                </label>
                <span className="text-[11px] text-slate-400">{t.optional}</span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                className="hidden"
                onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              />

              {optimizing ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 py-8 text-xs font-semibold text-slate-600">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  <span>{t.optimizingImage}</span>
                </div>
              ) : previewUrl ? (
                <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="max-h-56 w-full bg-slate-100 object-contain"
                  />
                  <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 bg-white px-3 py-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{t.changePicture}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t.removePicture}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
                    isDragging
                      ? 'border-emerald-500 bg-emerald-50/60'
                      : 'border-slate-200 bg-slate-50/70 hover:border-emerald-400 hover:bg-emerald-50/30'
                  }`}
                >
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-xs ring-1 ring-slate-200">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700">{t.uploadPrompt}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{t.uploadSubtext}</p>
                </div>
              )}
            </div>

            {/* Name */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="item-name" className="text-xs font-semibold text-slate-700">
                  {t.fieldName}
                </label>
                <span className="text-[11px] text-slate-400">{t.optional}</span>
              </div>
              <input
                id="item-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.fieldNamePlaceholder}
                maxLength={160}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Box Capacity & Category */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="item-capacity"
                    className="text-xs font-semibold text-slate-700"
                  >
                    {t.fieldCapacity}
                  </label>
                  <span className="text-[11px] text-slate-400">{t.optional}</span>
                </div>
                <input
                  id="item-capacity"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  dir="ltr"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder={t.fieldCapacityPlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-1 text-[11px] text-slate-400">{t.fieldCapacityHint}</p>
              </div>

              <div ref={categoryDropdownRef} className="relative">
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="item-category"
                    className="text-xs font-semibold text-slate-700"
                  >
                    {t.fieldCategory}
                  </label>
                  <span className="text-[11px] text-slate-400">{t.optional}</span>
                </div>
                <div className="relative">
                  <input
                    id="item-category"
                    type="text"
                    autoComplete="off"
                    value={category}
                    onFocus={() => setCategoryDropdownOpen(true)}
                    onChange={(e) => {
                      setCategory(e.target.value);
                      setCategoryDropdownOpen(true);
                    }}
                    placeholder={t.fieldCategoryPlaceholder}
                    maxLength={80}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 ps-3.5 pe-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setCategoryDropdownOpen((prev) => !prev)}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    aria-label={t.fieldCategory}
                  >
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${
                        categoryDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                </div>

                {categoryDropdownOpen && (
                  <div className="absolute z-30 mt-1.5 max-h-52 w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                    {filteredCategories.length > 0 && (
                      <>
                        <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t.savedCategoriesHeading}
                        </div>
                        {filteredCategories.map((cat) => {
                          const isSelected =
                            category.trim().toLowerCase() === cat.toLowerCase();
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                setCategory(cat);
                                setCategoryDropdownOpen(false);
                              }}
                              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-start text-xs font-semibold transition ${
                                isSelected
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span className="truncate">{cat}</span>
                              {isSelected && (
                                <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                              )}
                            </button>
                          );
                        })}
                      </>
                    )}

                    {category.trim() && !isExactExistingCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          setCategory(category.trim());
                          setCategoryDropdownOpen(false);
                        }}
                        className="mt-0.5 flex w-full items-center gap-1.5 rounded-xl bg-emerald-50/70 px-3 py-2 text-start text-xs font-bold text-emerald-800 transition hover:bg-emerald-100/80"
                      >
                        <Plus className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {t.addNewCategoryOption(category.trim())}
                        </span>
                      </button>
                    )}

                    {categories.length === 0 && !category.trim() && (
                      <div className="px-3 py-2.5 text-xs text-slate-400">
                        {t.noSavedCategoriesYet}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Pricing Section: Separate Optional Currency for Item (Pcs) & Box */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Per 1 Item Price + Currency */}
              <div className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="price-item"
                    className="text-xs font-bold text-slate-800"
                  >
                    {t.fieldPriceItem} ({activeItemCurrency})
                  </label>
                  <span className="text-[11px] text-slate-400">{t.optional}</span>
                </div>

                <input
                  id="price-item"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  dir="ltr"
                  value={pricePerItem}
                  onChange={(e) => setPricePerItem(e.target.value)}
                  placeholder={t.pricePlaceholder}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />

                <div className="flex flex-wrap items-center gap-1">
                  {currencyPresets.map((preset) => {
                    const selected = activeItemCurrency === preset;
                    return (
                      <button
                        key={`item-${preset}`}
                        type="button"
                        onClick={() => setItemCurrency(preset)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                          selected
                            ? 'bg-slate-900 text-white shadow-2xs'
                            : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={16}
                    value={itemCurrency}
                    onChange={(e) => setItemCurrency(e.target.value)}
                    placeholder={t.currencyCustomPlaceholder}
                    aria-label={`${t.fieldPriceItem} ${t.fieldItemCurrency}`}
                    className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Per 1 Box Price + Currency */}
              <div className="space-y-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="price-box"
                    className="text-xs font-bold text-emerald-950"
                  >
                    {t.fieldPriceBox} ({activeBoxCurrency})
                  </label>
                  <span className="text-[11px] text-emerald-700/70">{t.optional}</span>
                </div>

                <input
                  id="price-box"
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  dir="ltr"
                  value={pricePerBox}
                  onChange={(e) => setPricePerBox(e.target.value)}
                  placeholder={t.pricePlaceholder}
                  className="w-full rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />

                <div className="flex flex-wrap items-center gap-1">
                  {currencyPresets.map((preset) => {
                    const selected = activeBoxCurrency === preset;
                    return (
                      <button
                        key={`box-${preset}`}
                        type="button"
                        onClick={() => setBoxCurrency(preset)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                          selected
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'border border-emerald-200/80 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-800'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={16}
                    value={boxCurrency}
                    onChange={(e) => setBoxCurrency(e.target.value)}
                    placeholder={t.currencyCustomPlaceholder}
                    aria-label={`${t.fieldPriceBox} ${t.fieldItemCurrency}`}
                    className="w-16 rounded-lg border border-emerald-200/80 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Description */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="item-description"
                  className="text-xs font-semibold text-slate-700"
                >
                  {t.fieldDescription}
                </label>
                <span className="text-[11px] text-slate-400">{t.optional}</span>
              </div>
              <textarea
                id="item-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.fieldDescriptionPlaceholder}
                maxLength={2000}
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Visibility Switch */}
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-800">
                  {t.fieldVisibility}
                </div>
                <div className="text-xs text-slate-500">{t.fieldVisibilityDesc}</div>
              </div>
              <div className="relative inline-flex shrink-0 items-center">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="peer sr-only"
                />
                <div className="h-6 w-11 rounded-full bg-slate-300 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500/40" />
                <div className="pointer-events-none absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-xs transition peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5" />
              </div>
            </label>
          </div>

          {/* Sticky Footer */}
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
              disabled={saving || optimizing}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving
                ? t.saving
                : editingItem
                  ? t.saveChangesBtn
                  : t.createItemBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
