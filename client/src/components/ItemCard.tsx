import { Package, Tag } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { formatPrice } from '../lib/format';
import type { CatalogItem, StoreSettings } from '../types';

interface ItemCardProps {
  item: CatalogItem;
  settings: StoreSettings;
  onSelect: (item: CatalogItem) => void;
}

export function ItemCard({ item, settings, onSelect }: ItemCardProps) {
  const { t } = useLanguage();

  const itemPrice = formatPrice(item.pricePerItem, settings);
  const boxPrice = formatPrice(item.pricePerBox, settings);
  const hasPrices = Boolean(itemPrice || boxPrice);
  const hasBothPrices = Boolean(itemPrice && boxPrice);
  const hasImage = Boolean(item.imageUrl);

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
      className={`group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-start shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
        !hasImage ? 'border-t-4 border-t-emerald-600/80' : ''
      }`}
    >
      {hasImage && (
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100">
          <img
            src={item.imageUrl!}
            alt={item.name || t.appTitle}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          {item.category && (
            <span className="absolute start-3 top-3 max-w-[80%] truncate rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-xs backdrop-blur-xs">
              {item.category}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-3 p-4">
        {!hasImage && item.category && (
          <div>
            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200/60">
              {item.category}
            </span>
          </div>
        )}

        {(item.name || item.description) && (
          <div className="space-y-1.5">
            {item.name && (
              <h2 className="text-base font-bold leading-snug text-slate-900 line-clamp-2">
                {item.name}
              </h2>
            )}
            {item.description && (
              <p className="text-sm leading-relaxed text-slate-600 line-clamp-3 whitespace-pre-line">
                {item.description}
              </p>
            )}
          </div>
        )}

        {hasPrices && (
          <div
            className={`mt-auto grid gap-2 pt-2 border-t border-slate-100 ${
              hasBothPrices ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {itemPrice && (
              <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70">
                <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <Tag className="h-3 w-3 text-emerald-600 shrink-0" />
                  <span className="truncate">{t.pricePerItem}</span>
                </div>
                <div
                  dir="ltr"
                  className="mt-0.5 text-start text-base font-extrabold text-slate-900"
                >
                  {itemPrice}
                </div>
              </div>
            )}

            {boxPrice && (
              <div className="rounded-xl bg-emerald-50/70 px-3 py-2 ring-1 ring-emerald-200/70">
                <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                  <Package className="h-3 w-3 text-emerald-700 shrink-0" />
                  <span className="truncate">{t.pricePerBox}</span>
                </div>
                <div
                  dir="ltr"
                  className="mt-0.5 text-start text-base font-extrabold text-emerald-950"
                >
                  {boxPrice}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
