import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 z-[60] flex flex-col gap-2 max-w-xs w-[calc(100vw-2rem)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
              ? AlertCircle
              : Info;
        const borderClass =
          toast.tone === 'success'
            ? 'border-emerald-400/35'
            : toast.tone === 'error'
              ? 'border-[#FE2C55]/50'
              : 'border-white/15';
        const iconClass =
          toast.tone === 'success'
            ? 'text-emerald-400'
            : toast.tone === 'error'
              ? 'text-[#FE2C55]'
              : 'text-[#FF6B85]';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-[#141419]/95 backdrop-blur-xl border ${borderClass} shadow-2xl text-xs sm:text-sm text-white`}
          >
            <Icon className={`w-4 h-4 shrink-0 ${iconClass}`} aria-hidden="true" />
            <span className="flex-1">{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
