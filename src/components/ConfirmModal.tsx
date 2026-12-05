import { AlertTriangle, X } from 'lucide-react';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n/useI18n';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'accent';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  isOpen,
  title,
  description,
  confirmLabel,
  cancelLabel,
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const { t } = useI18n();
  const effectiveConfirmLabel = confirmLabel ?? t('common.confirm');
  const effectiveCancelLabel = cancelLabel ?? t('common.cancel');
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[900] flex items-center justify-center bg-ks-overlay p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="w-full max-w-[420px] rounded-[8px] border border-ks-border bg-ks-surface"
      >
        <div className="flex items-start justify-between gap-3 border-b border-ks-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            {variant === 'danger' && (
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400">
                <AlertTriangle className="h-3.5 w-3.5" />
              </div>
            )}
            <h2 id="confirm-modal-title" className="text-[15px] font-semibold text-ks-text">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t('common.close')}
            className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4 text-[13px] leading-relaxed text-ks-muted">{description}</div>

        <div className="flex items-center justify-end gap-2 border-t border-ks-border bg-ks-chrome px-5 py-3 rounded-b-[8px]">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3.5 text-[13px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
          >
            {effectiveCancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-8 rounded-[6px] px-3.5 text-[13px] font-semibold transition-colors duration-[170ms] ${
              variant === 'danger'
                ? 'border border-red-500/40 bg-red-500/90 text-white hover:bg-red-500'
                : 'bg-ks-accent text-ks-accent-text hover:bg-ks-accent-hover'
            }`}
          >
            {effectiveConfirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
