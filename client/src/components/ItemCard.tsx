import { Check, Layers, Minus, Package, Plus, Tag } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatPrice } from '../lib/format';
import {
  formatBoxCapacity,
  formatLineSubtotalText,
  formatOrderQty,
  getUnitLabels,
} from '../lib/order';
import type { CatalogItem, OrderSelection, StoreSettings } from '../types';

interface ItemCardProps {
  item: CatalogItem;
  settings: StoreSettings;
  ordersEnabled: boolean;
  selection?: OrderSelection;
  onToggleSelect: (item: CatalogItem) => void;
  onChangeQty: (itemId: number, patch: Partial<OrderSelection>) => void;
  onSelect: (item: CatalogItem) => void;
}

export function ItemCard({
  item,
  settings,
  ordersEnabled,
  selection,
  onToggleSelect,
  onChangeQty,
  onSelect,
}: ItemCardProps) {
  const { lang, t } = useLanguage();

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
  const hasPrices = Boolean(itemPrice || boxPrice);
  const hasBothPrices = Boolean(itemPrice && boxPrice);
  const hasImage = Boolean(item.imageUrl);
  const isChecked = Boolean(selection);
  const { boxLabel, itemLabel } = getUnitLabels(settings, lang);
  const capacityText = formatBoxCapacity(item.capacity, settings, lang);

  const formattedSubtotal =
    selection && (selection.boxQty > 0 || selection.itemQty > 0)
      ? formatLineSubtotalText(
          {
            itemId: item.id,
            name: item.name,
            capacity: item.capacity,
            currency: item.currency || settings.currencySymbol,
            itemCurrency: item.itemCurrency || item.currency,
            boxCurrency: item.boxCurrency || item.currency,
            pricePerBox: item.pricePerBox,
            pricePerItem: item.pricePerItem,
            boxQty: selection.boxQty,
            itemQty: selection.itemQty,
          },
          settings
        )
      : null;

  const parseIntSafe = (raw: string) => {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(99999, n);
  };

  return (
    <article
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      role="button"
      tabIndex={0}
      className={`group flex flex-col overflow-hidden rounded-2xl border bg-white text-start shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
        isChecked
          ? 'border-emerald-500 ring-2 ring-emerald-500/25'
          : 'border-slate-200/90 hover:border-emerald-200'
      } ${!hasImage ? 'border-t-4 border-t-emerald-600/80' : ''}`}
    >
      {hasImage && (
        <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 sm:aspect-[4/3]">
          <img
            src={item.imageUrl!}
            alt={item.name || t.appTitle}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          {item.category && (
            <span className="absolute start-2.5 top-2.5 max-w-[75%] truncate rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs sm:start-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[11px]">
              {item.category}
            </span>
          )}
          {isChecked && (
            <span className="absolute end-2.5 top-2.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm sm:end-3 sm:top-3 sm:h-7 sm:w-7">
              <Check className="h-3.5 w-3.5 stroke-[3] sm:h-4 sm:w-4" />
            </span>
          )}
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3 sm:gap-3 sm:p-4">
        {!hasImage && item.category && (
          <div>
            <span className="inline-flex max-w-full truncate items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/60">
              {item.category}
            </span>
          </div>
        )}

        {(item.name || item.capacity || item.description) && (
          <div className="min-w-0 space-y-1">
            {(item.name || item.capacity) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {item.name && (
                  <h2 className="break-words text-sm font-bold leading-snug text-slate-900 line-clamp-2 sm:text-base">
                    {item.name}
                  </h2>
                )}
                {capacityText && (
                  <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-sky-200/80 sm:text-[11px]">
                    <Layers className="h-3 w-3 shrink-0 text-sky-600" />
                    <span className="truncate">{capacityText}</span>
                  </span>
                )}
              </div>
            )}
            {item.description && (
              <p className="break-words text-xs leading-relaxed text-slate-600 line-clamp-2 whitespace-pre-line sm:text-sm sm:line-clamp-3">
                {item.description}
              </p>
            )}
          </div>
        )}

        {hasPrices && (
          <div
            className={`mt-auto grid gap-1.5 border-t border-slate-100 pt-2 sm:gap-2 ${
              hasBothPrices ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {itemPrice && (
              <div className="min-w-0 rounded-xl bg-slate-50 px-2.5 py-1.5 ring-1 ring-slate-200/70 sm:px-3 sm:py-2">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[11px]">
                  <Tag className="h-3 w-3 shrink-0 text-emerald-600" />
                  <span className="truncate">{t.pricePerItem}</span>
                </div>
                <div
                  dir="ltr"
                  className="mt-0.5 break-words text-start text-sm font-extrabold text-slate-900 sm:text-base"
                >
                  {itemPrice}
                </div>
              </div>
            )}

            {boxPrice && (
              <div className="min-w-0 rounded-xl bg-emerald-50/70 px-2.5 py-1.5 ring-1 ring-emerald-200/70 sm:px-3 sm:py-2">
                <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 sm:text-[11px]">
                  <Package className="h-3 w-3 shrink-0 text-emerald-700" />
                  <span className="truncate">{t.pricePerBox}</span>
                </div>
                <div
                  dir="ltr"
                  className="mt-0.5 break-words text-start text-sm font-extrabold text-emerald-950 sm:text-base"
                >
                  {boxPrice}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Client Buy Selection Checkbox + Box & Sub-Level Quantity Inputs */}
        {ordersEnabled && (
          <div
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className={`${!hasPrices ? 'mt-auto' : ''} border-t border-slate-100 pt-2.5`}
          >
            <label className="flex cursor-pointer items-center justify-between gap-2 select-none">
              <span className="flex min-w-0 items-center gap-2">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleSelect(item)}
                  className="h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 accent-emerald-600 focus:ring-emerald-500"
                />
                <span
                  className={`truncate text-xs font-bold ${
                    isChecked ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                >
                  {isChecked ? t.selectedBadge : t.selectToBuy}
                </span>
              </span>

              {isChecked && selection && (selection.boxQty > 0 || selection.itemQty > 0) && (
                <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 sm:text-[11px]">
                  {formatOrderQty(selection.boxQty, selection.itemQty, settings, lang)}
                </span>
              )}
            </label>

            {isChecked && selection && (
              <div className="mt-2 space-y-2 rounded-xl bg-emerald-50/60 p-2 ring-1 ring-emerald-200/80 sm:p-2.5">
                <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                  {/* Main Unit (Box) */}
                  <div className="min-w-0">
                    <label className="mb-1 block truncate text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                      {boxLabel}
                    </label>
                    <div className="flex items-center overflow-hidden rounded-lg border border-emerald-200 bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeQty(item.id, {
                            boxQty: Math.max(0, selection.boxQty - 1),
                          })
                        }
                        className="flex h-7 w-6 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100 sm:h-8 sm:w-7"
                        aria-label={`Decrease ${boxLabel}`}
                      >
                        <Minus className="h-3 w-3" />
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
                        className="h-7 w-full min-w-0 bg-transparent text-center text-xs font-extrabold text-slate-900 focus:outline-none sm:h-8 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeQty(item.id, {
                            boxQty: Math.min(99999, selection.boxQty + 1),
                          })
                        }
                        className="flex h-7 w-6 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100 sm:h-8 sm:w-7"
                        aria-label={`Increase ${boxLabel}`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Sub-Level Unit (Pcs) */}
                  <div className="min-w-0">
                    <label className="mb-1 block truncate text-[10px] font-bold uppercase tracking-wide text-slate-600">
                      {itemLabel}
                    </label>
                    <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeQty(item.id, {
                            itemQty: Math.max(0, selection.itemQty - 1),
                          })
                        }
                        className="flex h-7 w-6 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100 sm:h-8 sm:w-7"
                        aria-label={`Decrease ${itemLabel}`}
                      >
                        <Minus className="h-3 w-3" />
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
                        className="h-7 w-full min-w-0 bg-transparent text-center text-xs font-extrabold text-slate-900 focus:outline-none sm:h-8 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChangeQty(item.id, {
                            itemQty: Math.min(99999, selection.itemQty + 1),
                          })
                        }
                        className="flex h-7 w-6 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100 sm:h-8 sm:w-7"
                        aria-label={`Increase ${itemLabel}`}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {formattedSubtotal && (
                  <div className="flex flex-wrap items-center justify-between gap-1 border-t border-emerald-200/60 pt-1.5 text-[11px]">
                    <span className="font-medium text-emerald-800">
                      {t.estimatedTotal}
                    </span>
                    <span dir="ltr" className="font-extrabold text-emerald-950">
                      {formattedSubtotal}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
