import { Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TopRowInput } from '../hooks/useKeepsakeStore';
import { useI18n } from '../i18n/useI18n';
import { TIER_COLOR_PALETTE, type TopTierRow } from '../types/models';

interface TopRowModalProps {
  isOpen: boolean;
  row?: TopTierRow | null;
  scopeCategoryId: string | null;
  onClose: () => void;
  onSave: (input: TopRowInput) => Promise<void> | void;
  onRequestDelete?: (row: TopTierRow) => void;
}

export function TopRowModal({
  isOpen,
  row,
  scopeCategoryId,
  onClose,
  onSave,
  onRequestDelete,
}: TopRowModalProps) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [color, setColor] = useState(TIER_COLOR_PALETTE[3]);
  const [isSaving, setIsSaving] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (row) {
      setTitle(row.title);
      setColor(row.color);
    } else {
      setTitle('');
      setColor(TIER_COLOR_PALETTE[3]);
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [isOpen, row]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);
    try {
      await onSave({
        id: row?.id,
        categoryId: row ? row.categoryId : scopeCategoryId,
        title: title.trim(),
        color,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[850] flex items-center justify-center bg-ks-overlay p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="top-row-modal-title"
        className="w-full max-w-[420px] rounded-[8px] border border-ks-border bg-ks-surface"
      >
        <div className="flex items-center justify-between border-b border-ks-border px-5 py-4">
          <h2 id="top-row-modal-title" className="text-[15px] font-semibold text-ks-text">
            {row ? t('topRowModal.editTitle') : t('topRowModal.newTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-4 px-5 py-5">
            <div>
              <label
                htmlFor="top-row-title-input"
                className="mb-1.5 block text-[12px] font-medium text-ks-muted"
              >
                {t('topRowModal.nameLabel')} <span className="text-ks-accent-fg">*</span>
              </label>
              <input
                ref={inputRef}
                id="top-row-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('topRowModal.namePlaceholder')}
                className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 text-[13px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-2 text-[12px] font-medium text-ks-muted">
                {t('topRowModal.accentColorLabel')}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {TIER_COLOR_PALETTE.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={t('common.chooseColorAria', { hex })}
                    style={{ backgroundColor: hex }}
                    className={`h-6 w-6 rounded-[4px] transition-transform duration-[140ms] ${
                      color === hex
                        ? 'scale-110 ring-2 ring-ks-text ring-offset-2 ring-offset-ks-surface'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Live mini preview of row header */}
            <div className="pt-1">
              <div className="mb-1.5 text-[11px] text-ks-subtle">
                {t('topRowModal.previewLabel')}
              </div>
              <div
                style={{
                  backgroundColor: `${color}16`,
                  borderColor: `${color}55`,
                }}
                className="flex items-center gap-2 rounded-[6px] border px-3 py-2"
              >
                <span
                  style={{ backgroundColor: color }}
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                />
                <span className="truncate text-[13px] font-semibold text-ks-text">
                  {title.trim() || t('topRowModal.previewFallback')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-b-[8px] border-t border-ks-border bg-ks-chrome px-5 py-3">
            <div>
              {row && onRequestDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDelete(row);
                  }}
                  className="flex h-8 items-center gap-1.5 rounded-[6px] border border-transparent px-2.5 text-[12px] font-medium text-red-600 transition-colors duration-[170ms] hover:border-red-500/30 hover:bg-red-500/10 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('common.delete')}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3.5 text-[13px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={!title.trim() || isSaving}
                className="h-8 rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {row ? t('common.save') : t('topRowModal.addRow')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
