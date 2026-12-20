import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  MessageCircle,
  Minus,
  Plus,
  Send,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { ApiError, api } from '../lib/api';
import { buildWhatsappUrl } from '../lib/format';
import {
  buildOrderText,
  calculateOrderTotals,
  formatBoxCapacity,
  formatLineSubtotalText,
  getUnitLabels,
  hasAnyOrderTotal,
} from '../lib/order';
import type {
  LocalRecentOrder,
  OrderLineItem,
  OrderSelection,
  StoreSettings,
} from '../types';

interface OrderSummaryModalProps {
  open: boolean;
  slug: string;
  storeDisplayName: string;
  settings: StoreSettings;
  lines: OrderLineItem[];
  editingOrder: LocalRecentOrder | null;
  onChangeQty: (itemId: number, patch: Partial<OrderSelection>) => void;
  onRemoveItem: (itemId: number) => void;
  onClearAll: () => void;
  onCancelEdit: () => void;
  onOrderCreated: (saved: LocalRecentOrder) => void;
  onOrderUpdated: (updated: LocalRecentOrder) => void;
  onCopied: () => void;
  onClose: () => void;
}

export function OrderSummaryModal({
  open,
  slug,
  storeDisplayName,
  settings,
  lines,
  editingOrder,
  onChangeQty,
  onRemoveItem,
  onClearAll,
  onCancelEdit,
  onOrderCreated,
  onOrderUpdated,
  onCopied,
  onClose,
}: OrderSummaryModalProps) {
  const { lang, t } = useLanguage();
  const { boxLabel, itemLabel } = getUnitLabels(settings, lang);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerNote, setCustomerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canFallbackNewOrder, setCanFallbackNewOrder] = useState(false);
  const [submittedState, setSubmittedState] = useState<{
    orderId: number;
    wasUpdate: boolean;
    orderText: string;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setCanFallbackNewOrder(false);
    setSubmittedState(null);
    if (editingOrder) {
      setCustomerName(editingOrder.customerName);
      setCustomerPhone(editingOrder.customerPhone);
      setCustomerNote(editingOrder.customerNote);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, editingOrder, submitting, onClose]);

  if (!open) return null;

  const validLines = lines.filter((l) => l.boxQty > 0 || l.itemQty > 0);
  const totalsSummary = calculateOrderTotals(validLines, settings);

  const currentOrderText = buildOrderText({
    storeName: storeDisplayName,
    customerName,
    customerPhone,
    customerNote,
    lines: validLines,
    settings,
    lang,
    t,
  });

  const whatsappHref = settings.whatsappNumber
    ? buildWhatsappUrl(
        settings.whatsappNumber,
        submittedState?.orderText || currentOrderText
      )
    : null;

  const parseIntSafe = (raw: string) => {
    const n = parseInt(raw, 10);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.min(99999, n);
  };

  const handleCopyOrder = async () => {
    const text = submittedState?.orderText || currentOrderText;
    try {
      await navigator.clipboard.writeText(text);
      onCopied();
    } catch {
      window.prompt(t.copyOrderBtn, text);
    }
  };

  const submitAsNew = async () => {
    setError(null);
    setCanFallbackNewOrder(false);
    if (validLines.length === 0) {
      setError(t.orderZeroQtyWarning);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitPublicOrder(slug, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerNote: customerNote.trim(),
        items: validLines.map((l) => ({
          itemId: l.itemId,
          boxQty: l.boxQty,
          itemQty: l.itemQty,
        })),
      });

      const savedLocal: LocalRecentOrder = {
        orderId: res.order.id,
        editToken: res.editToken,
        customerName: res.order.customerName,
        customerPhone: res.order.customerPhone,
        customerNote: res.order.customerNote,
        items: res.order.items,
        createdAt: res.order.createdAt,
        updatedAt: res.order.updatedAt || res.order.createdAt,
      };

      onOrderCreated(savedLocal);
      setSubmittedState({
        orderId: res.order.id,
        wasUpdate: false,
        orderText: currentOrderText,
      });
      onClearAll();
      onCancelEdit();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCanFallbackNewOrder(false);

    if (validLines.length === 0) {
      setError(t.orderZeroQtyWarning);
      return;
    }

    if (!editingOrder) {
      await submitAsNew();
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.updatePublicOrder(slug, editingOrder.orderId, {
        editToken: editingOrder.editToken,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerNote: customerNote.trim(),
        items: validLines.map((l) => ({
          itemId: l.itemId,
          boxQty: l.boxQty,
          itemQty: l.itemQty,
        })),
      });

      const updatedLocal: LocalRecentOrder = {
        orderId: res.order.id,
        editToken: editingOrder.editToken,
        customerName: res.order.customerName,
        customerPhone: res.order.customerPhone,
        customerNote: res.order.customerNote,
        items: res.order.items,
        createdAt: res.order.createdAt,
        updatedAt: res.order.updatedAt || new Date().toISOString(),
      };

      onOrderUpdated(updatedLocal);
      setSubmittedState({
        orderId: res.order.id,
        wasUpdate: true,
        orderText: currentOrderText,
      });
      onClearAll();
      onCancelEdit();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 409)) {
        setCanFallbackNewOrder(true);
      }
      setError(err instanceof Error ? err.message : t.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4 backdrop-blur-xs"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${
                editingOrder
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-emerald-50 text-emerald-700'
              }`}
            >
              {editingOrder ? (
                <Edit3 className="h-4 w-4 sm:h-5 sm:w-5" />
              ) : (
                <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                {editingOrder
                  ? t.editOrderModalTitle(editingOrder.orderId)
                  : t.orderSummaryTitle}
              </h2>
              <p className="truncate text-xs text-slate-500">{t.orderSummarySubtitle}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Submitted / Updated Confirmation Screen */}
        {submittedState ? (
          <div className="space-y-5 p-6 text-center sm:p-7">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">
                {submittedState.wasUpdate
                  ? t.orderUpdatedClientTitle(submittedState.orderId)
                  : t.orderSubmittedTitle}
              </h3>
              <p className="mt-1.5 text-sm text-slate-600">
                {submittedState.wasUpdate
                  ? t.orderUpdatedClientDesc
                  : t.orderSubmittedDesc}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>{t.sendOrderWhatsappBtn}</span>
                </a>
              )}

              <button
                type="button"
                onClick={handleCopyOrder}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Copy className="h-4 w-4" />
                <span>{t.copyOrderBtn}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                {t.orderDoneBtn}
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmitOrder}
            className="flex flex-1 flex-col overflow-x-hidden overflow-y-auto"
          >
            <div className="space-y-3.5 px-4 py-4 sm:space-y-4 sm:px-6 sm:py-5">
              {error && (
                <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  <p>{error}</p>
                  {canFallbackNewOrder && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitAsNew()}
                      className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-rose-800"
                    >
                      {t.submitAsNewOrderBtn}
                    </button>
                  )}
                </div>
              )}

              {/* Selected Items List */}
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/90 bg-slate-50/40">
                {lines.map((line) => {
                  const formattedSub = formatLineSubtotalText(line, settings);
                  const capText = formatBoxCapacity(line.capacity, settings, lang);

                  return (
                    <div key={line.itemId} className="space-y-2.5 p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-slate-900">
                              {line.name || `#${line.itemId}`}
                            </span>
                            {capText && (
                              <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-800 ring-1 ring-sky-200/70">
                                {capText}
                              </span>
                            )}
                          </div>
                          {formattedSub && (
                            <div
                              dir="ltr"
                              className="mt-0.5 text-start text-xs font-extrabold text-emerald-700"
                            >
                              {formattedSub}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(line.itemId)}
                          className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          aria-label={t.delete}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="min-w-0">
                          <label className="mb-1 block truncate text-[10px] font-bold uppercase text-emerald-800">
                            {boxLabel}
                          </label>
                          <div className="flex items-center overflow-hidden rounded-lg border border-emerald-200 bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                onChangeQty(line.itemId, {
                                  boxQty: Math.max(0, line.boxQty - 1),
                                })
                              }
                              className="flex h-8 w-8 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={99999}
                              inputMode="numeric"
                              dir="ltr"
                              value={line.boxQty}
                              onChange={(e) =>
                                onChangeQty(line.itemId, {
                                  boxQty: parseIntSafe(e.target.value),
                                })
                              }
                              className="h-8 w-full min-w-0 text-center text-xs font-extrabold text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onChangeQty(line.itemId, {
                                  boxQty: Math.min(99999, line.boxQty + 1),
                                })
                              }
                              className="flex h-8 w-8 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        <div className="min-w-0">
                          <label className="mb-1 block truncate text-[10px] font-bold uppercase text-slate-600">
                            {itemLabel}
                          </label>
                          <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white">
                            <button
                              type="button"
                              onClick={() =>
                                onChangeQty(line.itemId, {
                                  itemQty: Math.max(0, line.itemQty - 1),
                                })
                              }
                              className="flex h-8 w-8 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={99999}
                              inputMode="numeric"
                              dir="ltr"
                              value={line.itemQty}
                              onChange={(e) =>
                                onChangeQty(line.itemId, {
                                  itemQty: parseIntSafe(e.target.value),
                                })
                              }
                              className="h-8 w-full min-w-0 text-center text-xs font-extrabold text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                onChangeQty(line.itemId, {
                                  itemQty: Math.min(99999, line.itemQty + 1),
                                })
                              }
                              className="flex h-8 w-8 shrink-0 items-center justify-center text-slate-600 hover:bg-slate-100"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Totals in All Currencies */}
              {hasAnyOrderTotal(totalsSummary) && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-white">
                  <span className="text-xs font-bold uppercase tracking-wide text-slate-300">
                    {t.estimatedTotal}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {totalsSummary.equivalentTotals.map((tot, idx) => (
                      <span key={`eq-${tot.currency}`} className="inline-flex items-center gap-1.5">
                        {idx > 0 && (
                          <span className="text-xs font-bold text-slate-400">/</span>
                        )}
                        <span
                          dir="ltr"
                          className="rounded-lg bg-white/15 px-2.5 py-1 text-sm font-extrabold"
                        >
                          {tot.formatted}
                        </span>
                      </span>
                    ))}
                    {totalsSummary.unconvertedTotals.map((tot, idx) => (
                      <span key={`unc-${tot.currency}`} className="inline-flex items-center gap-1.5">
                        {(totalsSummary.equivalentTotals.length > 0 || idx > 0) && (
                          <span className="text-xs font-bold text-emerald-300">+</span>
                        )}
                        <span
                          dir="ltr"
                          className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-sm font-extrabold text-emerald-200"
                        >
                          {tot.formatted}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Customer Info */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {t.customerNameLabel} *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t.customerNamePlaceholder}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      {t.customerPhoneLabel}
                    </label>
                    <span className="text-[11px] text-slate-400">{t.optional}</span>
                  </div>
                  <input
                    type="tel"
                    dir="ltr"
                    maxLength={40}
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder={t.customerPhonePlaceholder}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-700">
                      {t.customerNoteLabel}
                    </label>
                    <span className="text-[11px] text-slate-400">{t.optional}</span>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder={t.customerNotePlaceholder}
                    className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2 text-sm placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="space-y-2.5 border-t border-slate-100 bg-slate-50/70 px-4 py-3.5 sm:px-6 sm:py-4">
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="submit"
                  disabled={submitting || validLines.length === 0}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {submitting
                      ? editingOrder
                        ? t.savingOrderChanges
                        : t.submittingOrder
                      : editingOrder
                        ? t.saveOrderChangesBtn
                        : t.submitOrderBtn}
                  </span>
                </button>

                {whatsappHref && validLines.length > 0 && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 transition hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>{t.sendOrderWhatsappBtn}</span>
                  </a>
                )}
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={validLines.length === 0}
                  onClick={handleCopyOrder}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-slate-900 disabled:opacity-40"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t.copyOrderBtn}</span>
                </button>

                {editingOrder ? (
                  <button
                    type="button"
                    onClick={() => {
                      onCancelEdit();
                      onClearAll();
                      onClose();
                    }}
                    className="text-xs font-semibold text-rose-600 transition hover:text-rose-700"
                  >
                    {t.cancelEditOrder}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      onClose();
                    }}
                    className="text-xs font-semibold text-rose-600 transition hover:text-rose-700"
                  >
                    {t.clearOrderBtn}
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
