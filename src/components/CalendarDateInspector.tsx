import {
  ArrowRight,
  Bell,
  Cake,
  CalendarPlus,
  ExternalLink,
  Gift,
  Image as ImageIcon,
  MapPin,
  Repeat,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { Item, ItemImage, Tag } from '../types/models';
import {
  formatDaysRemaining,
  formatFullDate,
  getDaysDiffFromToday,
  pluralizeByLang,
} from '../utils/date';
import type { CalendarDisplayEvent } from '../utils/reminders';
import { normalizeExternalUrl } from '../utils/url';

interface CalendarDateInspectorProps {
  selectedDate: string | null;
  events: CalendarDisplayEvent[];
  tags: Tag[];
  items: Item[];
  isLightboxOpen: boolean;
  onClose: () => void;
  onOpenEventDetail: (event: CalendarDisplayEvent) => void;
  onCreateEventForDate: (isoDate: string) => void;
  onOpenLightbox: (images: ItemImage[], index: number, title: string) => void;
}

export function CalendarDateInspector({
  selectedDate,
  events,
  tags,
  items,
  isLightboxOpen,
  onClose,
  onOpenEventDetail,
  onCreateEventForDate,
  onOpenLightbox,
}: CalendarDateInspectorProps) {
  const { language, t } = useI18n();

  useEffect(() => {
    if (!selectedDate || isLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDate, isLightboxOpen, onClose]);

  const tagMap = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  if (!selectedDate) return null;

  const { dateLabel, weekdayLabel } = formatFullDate(selectedDate, language);
  const diffDays = getDaysDiffFromToday(selectedDate);
  const relativeLabel = diffDays !== null ? formatDaysRemaining(diffDays, language) : null;

  return (
    <aside
      aria-label={t('dateInspector.panelAria')}
      className="flex h-full w-full shrink-0 flex-col border-l border-ks-border bg-ks-chrome sm:w-[356px] xl:w-[392px]"
    >
      {/* Inspector Header */}
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-ks-border px-5 py-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[12px] text-ks-muted">
            <span className="capitalize">{weekdayLabel}</span>
            {relativeLabel && (
              <>
                <span className="text-ks-faint" aria-hidden="true">
                  ·
                </span>
                <span
                  className={
                    diffDays !== null && diffDays >= 0 && diffDays <= 7
                      ? 'font-medium text-ks-accent-fg'
                      : 'text-ks-subtle'
                  }
                >
                  {relativeLabel}
                </span>
              </>
            )}
          </div>
          <h3 className="mt-0.5 truncate text-[16px] font-semibold tracking-tight text-ks-text">
            {dateLabel}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={t('dateInspector.closePanelAria')}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-ks-border bg-ks-surface text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Events List */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {events.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ks-border bg-ks-surface/70 px-4 py-7 text-center">
            <p className="text-[13px] font-medium text-ks-text-2">
              {t('dateInspector.emptyTitle')}
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ks-subtle">
              {t('dateInspector.emptyDescription')}
            </p>
          </div>
        ) : (
          events.map((ev) => {
            const safeLocationUrl = ev.locationUrl
              ? normalizeExternalUrl(ev.locationUrl)
              : null;
            const resolvedTags = ev.tagIds
              .map((id) => tagMap.get(id))
              .filter((tag): tag is Tag => Boolean(tag));
            const linkedCount = ev.linkedItemIds.filter((id) => itemMap.has(id)).length;
            const coverImg = ev.images[0];

            return (
              <div
                key={ev.id}
                onClick={() => onOpenEventDetail(ev)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.code === 'Enter' || e.code === 'Space') {
                    e.preventDefault();
                    onOpenEventDetail(ev);
                  }
                }}
                className="group cursor-pointer rounded-xl border border-ks-border bg-ks-surface p-3.5 transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ks-accent"
              >
                {/* Top row: Title & Stars */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {ev.isBirthday && (
                        <Cake className="h-3.5 w-3.5 shrink-0 text-ks-accent-fg" />
                      )}
                      <h4 className="truncate text-[14px] font-semibold text-ks-text transition-colors duration-[170ms] group-hover:text-ks-accent-fg">
                        {ev.title}
                      </h4>
                    </div>

                    {/* Subtle unboxed metadata line */}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ks-muted">
                      <span
                        className="inline-flex items-center gap-0.5"
                        aria-label={t('dateInspector.importanceAria', {
                          stars: ev.importance,
                        })}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3 w-3 ${
                              star <= ev.importance
                                ? 'fill-amber-400 text-amber-600 dark:text-amber-400'
                                : 'text-ks-border-strong'
                            }`}
                          />
                        ))}
                      </span>

                      {ev.repeatYearly && (
                        <>
                          <span className="text-ks-faint" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 text-ks-muted">
                            <Repeat className="h-3 w-3 text-ks-subtle" />
                            <span>{t('dateInspector.yearly')}</span>
                          </span>
                        </>
                      )}

                      {ev.reminderDays.length > 0 && (
                        <>
                          <span className="text-ks-faint" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-ks-subtle">
                            <Bell className="h-3 w-3" />
                            <span>{ev.reminderDays.length}</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Thumbnail preview if present */}
                {coverImg && (
                  <div className="mt-3 overflow-hidden rounded-[8px] border border-ks-border bg-ks-bg">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenLightbox(ev.images, 0, ev.title);
                      }}
                      className="relative block h-28 w-full overflow-hidden text-left"
                      title={t('dateInspector.viewImageTitle')}
                    >
                      <img
                        src={coverImg.dataUrl}
                        alt={coverImg.description || ev.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-[170ms] hover:scale-[1.02]"
                      />
                      {ev.images.length > 1 && (
                        <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-[4px] bg-black/75 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-white">
                          <ImageIcon className="h-2.5 w-2.5" />
                          <span>{ev.images.length}</span>
                        </span>
                      )}
                    </button>
                  </div>
                )}

                {/* Location snippet */}
                {ev.locationName && (
                  <div className="mt-2.5 flex items-center justify-between gap-2 text-[12px] text-ks-text-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-ks-accent-fg" />
                      <span className="truncate">{ev.locationName}</span>
                    </div>
                    {safeLocationUrl && (
                      <a
                        href={safeLocationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title={t('dateInspector.openLocationLinkTitle')}
                        className="inline-flex shrink-0 items-center gap-1 text-[11px] text-ks-accent-fg hover:text-ks-accent-hover"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}

                {/* Description excerpt */}
                {ev.description && (
                  <p className="mt-2 line-clamp-2 text-[12px] leading-relaxed text-ks-muted">
                    {ev.description}
                  </p>
                )}

                {/* Tags & linked items summary */}
                {(resolvedTags.length > 0 || linkedCount > 0) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-ks-muted">
                    {linkedCount > 0 && (
                      <span className="inline-flex items-center gap-1 text-ks-text-2">
                        <Gift className="h-3 w-3 text-ks-accent-fg" />
                        <span className="tabular-nums">
                          {linkedCount}{' '}
                          {pluralizeByLang(
                            linkedCount,
                            language,
                            t('common.linkedItemSingular'),
                            t('common.linkedItemFew'),
                            t('common.linkedItemMany')
                          )}
                        </span>
                      </span>
                    )}

                    {resolvedTags.map((tag) => (
                      <span
                        key={tag.id}
                        className="inline-flex items-center gap-1 text-ks-muted"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: tag.color }}
                        />
                        <span>{tag.name}</span>
                      </span>
                    ))}
                  </div>
                )}

                {/* Open full view action */}
                <div className="mt-3 flex items-center justify-between border-t border-ks-border pt-2.5">
                  <span className="text-[11px] text-ks-subtle">
                    {ev.isVirtualBirthday
                      ? t('dateInspector.profileDateLabel')
                      : t('dateInspector.detailsAndEditLabel')}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-ks-accent-fg transition-colors duration-[170ms] group-hover:text-ks-accent-hover">
                    <span>{t('dateInspector.openFull')}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Quick Add Action */}
      <div className="shrink-0 border-t border-ks-border bg-ks-chrome p-4">
        <button
          type="button"
          onClick={() => onCreateEventForDate(selectedDate)}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
        >
          <CalendarPlus className="h-4 w-4" />
          <span className="whitespace-nowrap">{t('dateInspector.addEventForDate')}</span>
        </button>
      </div>
    </aside>
  );
}
