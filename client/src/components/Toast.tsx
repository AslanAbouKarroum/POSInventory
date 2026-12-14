import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export function Toast({
  toast,
  onClose,
}: {
  toast: ToastMessage | null;
  onClose: () => void;
}) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div className="fixed inset-x-4 bottom-5 z-50 flex justify-center pointer-events-none">
      <div
        role="status"
        className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-lg ring-1 backdrop-blur-md transition ${
          isError
            ? 'bg-rose-950/95 text-rose-50 ring-rose-800'
            : 'bg-slate-900/95 text-white ring-slate-800'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
        )}
        <span>{toast.text}</span>
        <button
          type="button"
          onClick={onClose}
          className="ms-1 rounded-md p-0.5 text-slate-400 transition hover:text-white"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
