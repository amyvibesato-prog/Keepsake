import { ChevronLeft, ChevronRight, ExternalLink, Pencil, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../i18n/useI18n';
import type { ItemImage } from '../types/models';
import { parseTextWithUrls } from '../utils/url';

interface ImageLightboxProps {
  isOpen: boolean;
  images: ItemImage[];
  initialIndex?: number;
  itemTitle?: string;
  onClose: () => void;
  onEditItem?: () => void;
}

export function ImageLightbox({
  isOpen,
  images,
  initialIndex = 0,
  itemTitle,
  onClose,
  onEditItem,
}: ImageLightboxProps) {
  const { t } = useI18n();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    if (!isOpen) return;
    const safeIdx = Math.max(0, Math.min(initialIndex, Math.max(0, images.length - 1)));
    setCurrentIndex(safeIdx);
  }, [isOpen, initialIndex, images.length]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.code === 'ArrowLeft' && images.length > 1) {
        e.preventDefault();
        setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
      } else if (e.code === 'ArrowRight' && images.length > 1) {
        e.preventDefault();
        setCurrentIndex((prev) => (prev + 1) % images.length);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, images.length, onClose]);

  if (!isOpen || images.length === 0) return null;

  const activeImage = images[currentIndex] ?? images[0];
  const segments = parseTextWithUrls(activeImage.description ?? '');
  const hasMultiple = images.length > 1;

  const goPrev = () => setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
  const goNext = () => setCurrentIndex((prev) => (prev + 1) % images.length);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        itemTitle
          ? t('lightbox.dialogTitleWithName', { title: itemTitle })
          : t('lightbox.dialogTitleDefault')
      }
      className="fixed inset-0 z-[960] flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-[3px] md:p-8"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-full w-full max-w-[960px] flex-col overflow-hidden rounded-[8px] border border-ks-border bg-ks-chrome">
        {/* Lightbox Header */}
        <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-ks-border px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            {itemTitle && (
              <span className="truncate text-[13px] font-semibold text-ks-text">
                {itemTitle}
              </span>
            )}
            {hasMultiple && (
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-ks-muted">
                {currentIndex + 1} / {images.length}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {onEditItem && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditItem();
                }}
                className="flex h-7 items-center gap-1.5 rounded-[5px] border border-ks-border bg-ks-surface px-2.5 text-[12px] font-medium text-ks-text-2 transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text"
              >
                <Pencil className="h-3 w-3 text-ks-accent-fg" />
                <span>{t('lightbox.editItem')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('lightbox.closeAria')}
              className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-ks-border bg-ks-surface text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3 hover:text-ks-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Centered Image Stage */}
        <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden bg-ks-bg p-4">
          {hasMultiple && (
            <button
              type="button"
              onClick={goPrev}
              aria-label={t('lightbox.prevImageAria')}
              className="absolute left-3 z-10 flex h-9 w-9 items-center justify-center rounded-[6px] border border-ks-border bg-ks-surface/90 text-ks-text transition-colors duration-[170ms] hover:border-ks-accent hover:text-ks-accent-fg"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          <img
            src={activeImage.dataUrl}
            alt={activeImage.description || itemTitle || t('lightbox.defaultAlt')}
            referrerPolicy="no-referrer"
            className="max-h-[62vh] max-w-full rounded-[4px] object-contain"
          />

          {hasMultiple && (
            <button
              type="button"
              onClick={goNext}
              aria-label={t('lightbox.nextImageAria')}
              className="absolute right-3 z-10 flex h-9 w-9 items-center justify-center rounded-[6px] border border-ks-border bg-ks-surface/90 text-ks-text transition-colors duration-[170ms] hover:border-ks-accent hover:text-ks-accent-fg"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Description below image with clickable URLs */}
        <div className="shrink-0 border-t border-ks-border bg-ks-surface px-5 py-3.5">
          {segments.length > 0 ? (
            <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ks-text-2">
              {segments.map((seg, i) =>
                seg.type === 'link' && seg.href ? (
                  <a
                    key={i}
                    href={seg.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-baseline gap-1 text-ks-accent-fg underline decoration-ks-accent-border underline-offset-2 transition-colors duration-[170ms] hover:text-ks-accent-hover hover:decoration-ks-accent-hover"
                  >
                    <span className="break-all">{seg.value}</span>
                    <ExternalLink className="inline h-3 w-3 shrink-0 self-center" />
                  </a>
                ) : (
                  <span key={i}>{seg.value}</span>
                )
              )}
            </p>
          ) : (
            <p className="text-[12px] text-ks-subtle">{t('lightbox.noDescription')}</p>
          )}

          {/* Multi-image Thumbnail Strip */}
          {hasMultiple && (
            <div className="mt-3 flex items-center gap-2 overflow-x-auto border-t border-ks-border pt-3">
              {images.map((img, idx) => {
                const isSelected = idx === currentIndex;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={t('lightbox.imageIndexAria', { index: idx + 1 })}
                    className={`h-11 w-14 shrink-0 overflow-hidden rounded-[4px] border transition-colors duration-[170ms] ${
                      isSelected
                        ? 'border-ks-accent ring-1 ring-ks-accent/50'
                        : 'border-ks-border opacity-65 hover:border-ks-border-strong hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.dataUrl}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
