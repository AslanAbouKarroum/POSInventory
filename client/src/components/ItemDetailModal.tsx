import { useEffect } from 'react';
import { MessageCircle, Package, Tag, X } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { buildWhatsappUrl, formatPrice } from '../lib/format';
import type { CatalogItem, StoreSettings } from '../types';

interface ItemDetailModalProps {
  item: CatalogItem | null;
  settings: StoreSettings;
  onClose: () => void;
}

export function ItemDetailModal({ item, settings, onClose }: ItemDetailModalProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const itemPrice = formatPrice(item.pricePerItem, settings);
  const boxPrice = formatPrice(item.pricePerBox, settings);
  const hasBothPrices = Boolean(itemPrice && boxPrice);
  const labelForMessage =
    item.name || item.description?.slice(0, 60) || `#${item.id}`;
  const whatsappHref = settings.whatsappNumber
    ? buildWhatsappUrl(settings.whatsappNumber, t.whatsappGreeting(labelForMessage))
    : null;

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

        <div className="overflow-y-auto">
          {item.imageUrl && (
            <div className="flex max-h-[50vh] w-full items-center justify-center bg-slate-100">
              <img
                src={item.imageUrl}
                alt={item.name || t.appTitle}
                className="max-h-[50vh] w-full object-contain"
              />
            </div>
          )}

          <div className="space-y-4 p-6">
            {item.category && (
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200/70">
                {item.category}
              </span>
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
                  <div className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <Tag className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{t.pricePerItem}</span>
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 text-start text-xl font-extrabold text-slate-900"
                    >
                      {itemPrice}
                    </div>
                  </div>
                )}

                {boxPrice && (
                  <div className="rounded-2xl bg-emerald-50/80 p-3.5 ring-1 ring-emerald-200/80">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                      <Package className="h-3.5 w-3.5 text-emerald-700" />
                      <span>{t.pricePerBox}</span>
                    </div>
                    <div
                      dir="ltr"
                      className="mt-1 text-start text-xl font-extrabold text-emerald-950"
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
