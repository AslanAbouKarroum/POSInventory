import { useEffect } from 'react';
import { Layers, MessageCircle, Minus, Package, Plus, Tag, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { buildWhatsappUrl, formatPrice } from '../lib/format';
import { formatBoxCapacity, getUnitLabels } from '../lib/order';
import type { CatalogItem, OrderSelection, StoreSettings } from '../types';

interface ItemDetailModalProps {
  item: CatalogItem | null;
  settings: StoreSettings;
  ordersEnabled: boolean;
  selection?: OrderSelection;
  onToggleSelect: (item: CatalogItem) => void;
  onChangeQty: (itemId: number, patch: Partial<OrderSelection>) => void;
  onClose: () => void;
}

export function ItemDetailModal({
  item,
  settings,
  ordersEnabled,
  selection,
  onToggleSelect,
  onChangeQty,
  onClose,
}: ItemDetailModalProps) {
  const { lang, t } = useLanguage();

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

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
  const hasBothPrices = Boolean(itemPrice && boxPrice);
  const labelForMessage =
    item.name || item.description?.slice(0, 60) || `#${item.id}`;
  const whatsappHref = settings.whatsappNumber
    ? buildWhatsappUrl(settings.whatsappNumber, t.whatsappGreeting(labelForMessage))
    : null;
  const isChecked = Boolean(selection);
  const { boxLabel, itemLabel } = getUnitLabels(settings, lang);
  const capacityText = formatBoxCapacity(item.capacity, settings, lang);

  const parseIntSafe = (raw: string) => {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(99999, n);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute end-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-sm ring-1 ring-slate-200 backdrop-blur-xs transition hover:bg-white hover:text-slate-900"
          aria-label={t.close}
        >
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-x-hidden overflow-y-auto">
          {item.imageUrl && (
            <div className="flex max-h-[42vh] w-full items-center justify-center bg-slate-100">
              <img
                src={item.imageUrl}
                alt={item.name || t.appTitle}
                className="max-h-[42vh] w-full object-contain"
              />
            </div>
          )}

          <div className="space-y-3.5 p-4 sm:space-y-4 sm:p-6">
            {(item.category || item.capacity) && (
              <div className="flex flex-wrap items-center gap-2">
                {item.category && (
                  <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
                    {item.category}
                  </span>
                )}
                {capacityText && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800 ring-1 ring-sky-200/80">
                    <Layers className="h-3.5 w-3.5 text-sky-600" />
                    <span>{capacityText}</span>
                  </span>
                )}
              </div>
            )}

            {item.name && (
              <h2 className="text-xl font-extrabold leading-snug text-slate-900">
                {item.name}
              </h2>
            )}

            {(itemPrice || boxPrice) && (
              <div
                className={`grid gap-3 ${hasBothPrices ? 'grid-cols-2' : 'grid-cols-1'}`}
              >
                {itemPrice && (
                  <div className="min-w-0 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/80 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
                      <Tag className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span className="truncate">{t.pricePerItem}</span>
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 break-words text-start text-lg font-extrabold text-slate-900 sm:text-xl"
                    >
                      {itemPrice}
                    </div>
                  </div>
                )}

                {boxPrice && (
                  <div className="min-w-0 rounded-2xl bg-emerald-50/80 p-3 ring-1 ring-emerald-200/80 sm:p-3.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-emerald-700 sm:text-xs">
                      <Package className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      <span className="truncate">{t.pricePerBox}</span>
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 break-words text-start text-lg font-extrabold text-emerald-950 sm:text-xl"
                    >
                      {boxPrice}
                    </div>
                  </div>
                )}
              </div>
            )}

            {item.description && (
              <div className="rounded-2xl bg-slate-50/70 p-4 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                {item.description}
              </div>
            )}

            {/* Client Selection inside Detail Modal */}
            {ordersEnabled && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <label className="flex cursor-pointer items-center gap-2.5 select-none">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleSelect(item)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 accent-emerald-600"
                  />
                  <span
                    className={`text-sm font-bold ${
                      isChecked ? 'text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    {isChecked ? t.selectedBadge : t.selectToBuy}
                  </span>
                </label>

                {isChecked && selection && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        {boxLabel}
                      </label>
                      <div className="flex items-center overflow-hidden rounded-xl border border-emerald-200 bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeQty(item.id, {
                              boxQty: Math.max(0, selection.boxQty - 1),
                            })
                          }
                          className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={99999}
                          inputMode="numeric"
                          dir="ltr"
                          value={selection.boxQty}
                          onChange={(e) =>
                            onChangeQty(item.id, {
                              boxQty: parseIntSafe(e.target.value),
                            })
                          }
                          className="h-9 w-full min-w-0 text-center text-sm font-extrabold text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChangeQty(item.id, {
                              boxQty: Math.min(99999, selection.boxQty + 1),
                            })
                          }
                          className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600">
                        {itemLabel}
                      </label>
                      <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                        <button
                          type="button"
                          onClick={() =>
                            onChangeQty(item.id, {
                              itemQty: Math.max(0, selection.itemQty - 1),
                            })
                          }
                          className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={99999}
                          inputMode="numeric"
                          dir="ltr"
                          value={selection.itemQty}
                          onChange={(e) =>
                            onChangeQty(item.id, {
                              itemQty: parseIntSafe(e.target.value),
                            })
                          }
                          className="h-9 w-full min-w-0 text-center text-sm font-extrabold text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChangeQty(item.id, {
                              itemQty: Math.min(99999, selection.itemQty + 1),
                            })
                          }
                          className="flex h-9 w-9 items-center justify-center text-slate-600 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
              >
                <MessageCircle className="h-5 w-5" />
                <span>{t.inquireWhatsapp}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
