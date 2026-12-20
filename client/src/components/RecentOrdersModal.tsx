import { useEffect } from 'react';
import {
  Clock,
  Edit3,
  History,
  MessageCircle,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { buildWhatsappUrl } from '../lib/format';
import {
  buildOrderText,
  calculateOrderTotals,
  formatBoxCapacity,
  formatLineSubtotalText,
  formatOrderQty,
  formatOrderTotalsText,
  hasAnyOrderTotal,
} from '../lib/order';
import type { LocalRecentOrder, StoreSettings } from '../types';

interface RecentOrdersModalProps {
  open: boolean;
  storeDisplayName: string;
  settings: StoreSettings;
  orders: LocalRecentOrder[];
  onEditOrder: (order: LocalRecentOrder) => void;
  onRemoveOrder: (orderId: number) => void;
  onClose: () => void;
}

function wasEdited(order: LocalRecentOrder): boolean {
  if (!order.updatedAt || !order.createdAt) return false;
  return (
    Math.abs(new Date(order.updatedAt).getTime() - new Date(order.createdAt).getTime()) >
    5000
  );
}

export function RecentOrdersModal({
  open,
  storeDisplayName,
  settings,
  orders,
  onEditOrder,
  onRemoveOrder,
  onClose,
}: RecentOrdersModalProps) {
  const { lang, t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 sm:h-10 sm:w-10">
              <History className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                {t.recentOrdersTitle}
              </h2>
              <p className="text-xs text-slate-500">{t.recentOrdersSubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Orders List */}
        <div className="flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {orders.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              {t.noRecentOrders}
            </div>
          ) : (
            orders.map((order) => {
              const totalsSummary = calculateOrderTotals(order.items, settings);
              const edited = wasEdited(order);
              const whatsappHref = settings.whatsappNumber
                ? buildWhatsappUrl(
                    settings.whatsappNumber,
                    buildOrderText({
                      storeName: storeDisplayName,
                      customerName: order.customerName,
                      customerPhone: order.customerPhone,
                      customerNote: order.customerNote,
                      lines: order.items,
                      settings,
                      lang,
                      t,
                    })
                  )
                : null;

              return (
                <div
                  key={order.orderId}
                  className="rounded-2xl border border-slate-200/90 bg-slate-50/40 p-3.5 sm:p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200/70 pb-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-extrabold text-slate-900">
                          #{order.orderId}
                        </span>
                        <span className="truncate text-sm font-bold text-slate-800">
                          {order.customerName}
                        </span>
                        {edited && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200/80">
                            {t.orderEditedBadge}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span dir="ltr">
                          {new Date(order.updatedAt || order.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveOrder(order.orderId)}
                      title={t.removeFromHistory}
                      aria-label={t.removeFromHistory}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Items Snapshot */}
                  <div className="mt-2.5 divide-y divide-slate-200/60">
                    {order.items.map((line, idx) => {
                      const qtyText = formatOrderQty(
                        line.boxQty,
                        line.itemQty,
                        settings,
                        lang
                      );
                      const subText = formatLineSubtotalText(line, settings);
                      const capText = formatBoxCapacity(line.capacity, settings, lang);

                      return (
                        <div
                          key={`${line.itemId}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-1.5 py-1.5 text-xs"
                        >
                          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-800">
                              {line.name || `#${line.itemId}`}
                            </span>
                            {capText && (
                              <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-sky-200/70">
                                {capText}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800">
                              {qtyText}
                            </span>
                            {subText && (
                              <span dir="ltr" className="font-bold text-slate-900">
                                {subText}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {hasAnyOrderTotal(totalsSummary) && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-xs">
                      <span className="font-semibold text-slate-500">
                        {t.estimatedTotal}
                      </span>
                      <span dir="ltr" className="font-extrabold text-slate-900">
                        {formatOrderTotalsText(totalsSummary)}
                      </span>
                    </div>
                  )}

                  {/* Actions: Edit Order + optional WhatsApp */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEditOrder(order)}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-emerald-700"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{t.editOrderBtn}</span>
                    </button>

                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>{t.whatsappOrder}</span>
                      </a>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
