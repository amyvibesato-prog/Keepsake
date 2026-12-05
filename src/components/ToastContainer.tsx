import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n/useI18n';
import type { ToastMessage } from '../types/models';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  const { t } = useI18n();
  if (toasts.length === 0) return null;

  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[950] flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
            ? AlertCircle
            : Info;

        const iconColor =
          toast.type === 'success'
            ? 'text-ks-accent-fg'
            : toast.type === 'error'
            ? 'text-red-600 dark:text-red-400'
            : 'text-ks-muted';

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-2.5 rounded-[6px] border border-ks-border bg-ks-surface px-3.5 py-2.5 text-[13px] text-ks-text"
          >
            <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} />
            <span className="min-w-0 flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label={t('common.dismissNotification')}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-ks-subtle transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
}
