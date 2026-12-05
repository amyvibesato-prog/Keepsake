import {
  ArrowLeft,
  Bell,
  Cake,
  Check,
  ClipboardPaste,
  ExternalLink,
  Gift,
  ImagePlus,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Repeat,
  Save,
  Search,
  Star,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from 'react';
import type { CalendarEventInput, TagInput } from '../hooks/useKeepsakeStore';
import { translate, useI18n } from '../i18n/useI18n';
import {
  ALL_REMINDER_DAY_OPTIONS,
  DEFAULT_REMINDER_DAYS,
  TAG_COLOR_PALETTE,
  type CalendarEvent,
  type Item,
  type ItemImage,
  type Person,
  type Tag,
  type ToastMessage,
} from '../types/models';
import {
  formatDaysRemaining,
  formatFullDate,
  todayIsoDate,
} from '../utils/date';
import { generateId } from '../utils/id';
import { fileToDataUrl, validateAndLoadImageUrl } from '../utils/image';
import {
  getImportanceLabel,
  getNextOccurrence,
  getReminderChipLabel,
} from '../utils/reminders';
import { getDisplayHost, normalizeExternalUrl } from '../utils/url';

export interface DateDetailDraft {
  /** Existing saved event if editing */
  event: CalendarEvent | null;
  /** Pre-filled date (YYYY-MM-DD) when creating a new event or enriching birthday */
  initialDate: string;
  /** True when opened from the auto-surfaced virtual birthday entry */
  isVirtualBirthday?: boolean;
}

interface DateDetailViewProps {
  person: Person;
  draft: DateDetailDraft;
  tags: Tag[];
  items: Item[];
  isLightboxOpen: boolean;
  onBack: () => void;
  onSave: (input: CalendarEventInput) => Promise<CalendarEvent | null>;
  onRequestDelete: (event: CalendarEvent) => void;
  onCreateTag: (input: TagInput) => Promise<Tag | null>;
  onRequestDeleteTag: (tag: Tag) => void;
  onOpenItem: (item: Item) => void;
  onOpenLightbox: (images: ItemImage[], index: number, title: string) => void;
  onNotify: (message: string, type?: ToastMessage['type']) => void;
}

export function DateDetailView({
  person,
  draft,
  tags,
  items,
  isLightboxOpen,
  onBack,
  onSave,
  onRequestDelete,
  onCreateTag,
  onRequestDeleteTag,
  onOpenItem,
  onOpenLightbox,
  onNotify,
}: DateDetailViewProps) {
  const { language, t } = useI18n();
  const languageRef = useRef(language);
  languageRef.current = language;
  const existing = draft.event;

  const [title, setTitle] = useState(
    existing?.title ?? (draft.isVirtualBirthday ? t('workspace.birthday') : '')
  );
  const [date, setDate] = useState(
    existing?.date ??
      (draft.isVirtualBirthday && person.birthday
        ? person.birthday
        : draft.initialDate || todayIsoDate())
  );
  const [repeatYearly, setRepeatYearly] = useState(
    existing ? existing.repeatYearly : Boolean(draft.isVirtualBirthday)
  );
  const [importance, setImportance] = useState(
    existing?.importance ?? (draft.isVirtualBirthday ? 5 : 3)
  );
  const [locationName, setLocationName] = useState(existing?.locationName ?? '');
  const [locationUrl, setLocationUrl] = useState(existing?.locationUrl ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [images, setImages] = useState<ItemImage[]>(existing?.images ?? []);
  const [tagIds, setTagIds] = useState<string[]>(existing?.tagIds ?? []);
  const [linkedItemIds, setLinkedItemIds] = useState<string[]>(
    existing?.linkedItemIds ?? []
  );
  const [reminderDays, setReminderDays] = useState<number[]>(
    existing
      ? existing.reminderDays
      : draft.isVirtualBirthday
        ? [...DEFAULT_REMINDER_DAYS, 0]
        : [...DEFAULT_REMINDER_DAYS]
  );

  // Local interactive states
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isAddingImageUrl, setIsAddingImageUrl] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [itemSearch, setItemSearch] = useState('');
  const [showItemPicker, setShowItemPicker] = useState(false);

  // Inline tag creator state
  const [showNewTagForm, setShowNewTagForm] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(TAG_COLOR_PALETTE[0]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const isBirthdayLinked = Boolean(existing?.isBirthdayLinked || draft.isVirtualBirthday);

  // Sync form when switching to a different event draft
  useEffect(() => {
    const ev = draft.event;
    setTitle(
      ev?.title ??
        (draft.isVirtualBirthday ? translate(languageRef.current, 'workspace.birthday') : '')
    );
    setDate(
      ev?.date ??
        (draft.isVirtualBirthday && person.birthday
          ? person.birthday
          : draft.initialDate || todayIsoDate())
    );
    setRepeatYearly(ev ? ev.repeatYearly : Boolean(draft.isVirtualBirthday));
    setImportance(ev?.importance ?? (draft.isVirtualBirthday ? 5 : 3));
    setLocationName(ev?.locationName ?? '');
    setLocationUrl(ev?.locationUrl ?? '');
    setDescription(ev?.description ?? '');
    setImages(ev?.images ?? []);
    setTagIds(ev?.tagIds ?? []);
    setLinkedItemIds(ev?.linkedItemIds ?? []);
    setReminderDays(
      ev
        ? ev.reminderDays
        : draft.isVirtualBirthday
          ? [...DEFAULT_REMINDER_DAYS, 0]
          : [...DEFAULT_REMINDER_DAYS]
    );
    setTitleError(null);
    setItemSearch('');
    setShowItemPicker(false);
    setShowNewTagForm(false);

    if (!ev && !draft.isVirtualBirthday) {
      window.setTimeout(() => titleInputRef.current?.focus(), 40);
    }
  }, [draft, person.birthday]);

  // Strip deleted tags/items automatically if they disappear from store
  useEffect(() => {
    const validTagSet = new Set(tags.map((t) => t.id));
    setTagIds((prev) => prev.filter((id) => validTagSet.has(id)));
  }, [tags]);

  useEffect(() => {
    const validItemSet = new Set(items.map((i) => i.id));
    setLinkedItemIds((prev) => prev.filter((id) => validItemSet.has(id)));
  }, [items]);

  const appendImageFiles = useCallback(
    async (files: File[], sourceLabel?: string) => {
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) return;

      const added: ItemImage[] = [];
      for (const file of imageFiles) {
        try {
          const dataUrl = await fileToDataUrl(file, language);
          added.push({ id: generateId('cal_img'), dataUrl, description: '' });
        } catch (err) {
          onNotify(
            err instanceof Error ? err.message : t('errors.imageProcessFailed'),
            'error'
          );
        }
      }

      if (added.length > 0) {
        setImages((prev) => [...prev, ...added]);
        if (sourceLabel) {
          onNotify(sourceLabel, 'success');
        }
      }
    },
    [language, onNotify, t]
  );

  const handleAddImageUrl = async () => {
    const raw = imageUrlInput.trim();
    if (!raw || isAddingImageUrl) return;
    setIsAddingImageUrl(true);
    try {
      const validUrl = await validateAndLoadImageUrl(raw, language);
      setImages((prev) => [
        ...prev,
        {
          id: generateId('img'),
          dataUrl: validUrl,
          description: '',
        },
      ]);
      setImageUrlInput('');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : t('errors.imageUrlLoadFailed'),
        'error'
      );
    } finally {
      setIsAddingImageUrl(false);
    }
  };

  // Global Ctrl+V clipboard image paste listener
  useEffect(() => {
    if (isLightboxOpen) return;

    const handlePaste = (e: ClipboardEvent) => {
      const clipboardItems = e.clipboardData?.items;
      if (!clipboardItems) return;

      const pastedImages: File[] = [];
      for (let i = 0; i < clipboardItems.length; i++) {
        const entry = clipboardItems[i];
        if (entry.type.startsWith('image/')) {
          const file = entry.getAsFile();
          if (file) pastedImages.push(file);
        }
      }

      if (pastedImages.length > 0) {
        e.preventDefault();
        void appendImageFiles(
          pastedImages,
          pastedImages.length === 1
            ? t('dateDetail.pastedSingle')
            : t('dateDetail.pastedMultiple', { count: pastedImages.length })
        );
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isLightboxOpen, appendImageFiles, t]);

  const handleDropFiles = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) {
      void appendImageFiles(files);
    }
  };

  const handleToggleReminderDay = (dayVal: number) => {
    setReminderDays((prev) =>
      prev.includes(dayVal)
        ? prev.filter((d) => d !== dayVal)
        : [...prev, dayVal].sort((a, b) => b - a)
    );
  };

  const handleToggleTag = (id: string) => {
    setTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const handleCreateInlineTag = async () => {
    const trimmed = newTagName.trim();
    if (!trimmed) return;
    const created = await onCreateTag({ name: trimmed, color: newTagColor });
    if (created) {
      setTagIds((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
      setNewTagName('');
      setShowNewTagForm(false);
    }
  };

  const handleToggleLinkedItem = (itemId: string) => {
    setLinkedItemIds((prev) =>
      prev.includes(itemId)
        ? prev.filter((id) => id !== itemId)
        : [...prev, itemId]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setTitleError(t('dateDetail.titleRequiredError'));
      titleInputRef.current?.focus();
      return;
    }
    setTitleError(null);
    setIsSaving(true);
    try {
      await onSave({
        id: existing?.id,
        date: date || todayIsoDate(),
        title: title.trim(),
        description,
        importance,
        locationName: locationName.trim() || undefined,
        locationUrl: locationUrl.trim() || undefined,
        repeatYearly,
        reminderDays,
        images,
        tagIds,
        linkedItemIds,
        isBirthdayLinked,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const safeLocationHref = useMemo(
    () => (locationUrl.trim() ? normalizeExternalUrl(locationUrl) : null),
    [locationUrl]
  );

  const formattedDate = useMemo(() => formatFullDate(date, language), [date, language]);

  const nextOccurrenceInfo = useMemo(
    () => getNextOccurrence(date, repeatYearly),
    [date, repeatYearly]
  );

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);

  const linkedItems = useMemo(
    () =>
      linkedItemIds
        .map((id) => itemMap.get(id))
        .filter((i): i is Item => Boolean(i)),
    [linkedItemIds, itemMap]
  );

  const filteredPickerItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q) ||
        (item.price?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, itemSearch]);

  return (
    <form
      onSubmit={handleSubmit}
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-ks-bg"
    >
      {/* Top Sticky Detail Action Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-ks-border bg-ks-chrome px-5 py-3 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-ks-border bg-ks-surface px-3 text-[12px] font-medium text-ks-text-2 transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-ks-accent-fg" />
            <span>{t('dateDetail.backToCalendar')}</span>
          </button>

          <div className="hidden min-w-0 items-center gap-2 text-[12px] text-ks-muted sm:flex">
            <span className="truncate font-medium text-ks-text-2">
              {formattedDate.dateLabel}
            </span>
            {formattedDate.weekdayLabel && (
              <>
                <span className="text-ks-faint" aria-hidden="true">
                  ·
                </span>
                <span className="capitalize text-ks-subtle">
                  {formattedDate.weekdayLabel}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {existing && (
            <button
              type="button"
              onClick={() => onRequestDelete(existing)}
              className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] border border-ks-border bg-ks-surface px-3 text-[12px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-red-500/40 hover:bg-red-500/[0.08] hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('common.delete')}</span>
            </button>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[6px] bg-ks-accent px-4 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{existing ? t('common.saveChanges') : t('dateDetail.saveEvent')}</span>
          </button>
        </div>
      </div>

      {/* Main Scrollable Full-Page Body */}
      <div className="flex-1 overflow-y-auto px-5 py-6 lg:px-8">
        <div className="mx-auto grid w-full max-w-[1120px] grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
          {/* LEFT COLUMN: Core Event Info, Stars, Location, Memories, Images */}
          <div className="space-y-5">
            {/* Birthday-linked banner */}
            {isBirthdayLinked && (
              <div className="flex items-center gap-2.5 rounded-xl border border-ks-accent-border bg-ks-accent-soft px-4 py-2.5 text-[12px] text-ks-accent-fg">
                <Cake className="h-4 w-4 shrink-0 text-ks-accent-fg" />
                <span>{t('dateDetail.birthdayBanner', { name: person.name })}</span>
              </div>
            )}

            {/* Title + Date + Yearly Repeat */}
            <section className="rounded-xl border border-ks-border bg-ks-surface p-5">
              <div>
                <label
                  htmlFor="cal-event-title"
                  className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                >
                  {t('dateDetail.titleLabel')}
                </label>
                <input
                  ref={titleInputRef}
                  id="cal-event-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (titleError) setTitleError(null);
                  }}
                  placeholder={t('dateDetail.titlePlaceholder')}
                  className={`h-11 w-full rounded-[6px] border bg-ks-chrome px-3.5 text-[16px] font-semibold text-ks-text placeholder-ks-faint transition-colors duration-[170ms] focus:outline-none ${
                    titleError
                      ? 'border-red-500/70 focus:border-red-500'
                      : 'border-ks-border focus:border-ks-accent'
                  }`}
                />
                {titleError && (
                  <p className="mt-1 text-[12px] text-red-600 dark:text-red-400">{titleError}</p>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cal-event-date"
                    className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                  >
                    {t('dateDetail.dateLabel')}
                  </label>
                  <input
                    id="cal-event-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 font-mono text-[13px] tabular-nums text-ks-text transition-colors duration-[170ms] focus:border-ks-accent focus:outline-none"
                  />
                </div>

                <div className="flex items-end">
                  <div className="flex h-9 w-full items-center justify-between rounded-[6px] border border-ks-border bg-ks-chrome px-3">
                    <span className="flex items-center gap-2 text-[13px] text-ks-text-2">
                      <Repeat className="h-3.5 w-3.5 text-ks-accent-fg" />
                      <span>{t('dateDetail.repeatYearly')}</span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={repeatYearly}
                      onClick={() => setRepeatYearly((prev) => !prev)}
                      className={`relative h-5 w-9 shrink-0 rounded-full border transition-colors duration-[170ms] ${
                        repeatYearly
                          ? 'border-ks-accent bg-ks-accent'
                          : 'border-ks-border-strong bg-ks-surface-2'
                      }`}
                    >
                      <span
                        className={`block h-3.5 w-3.5 rounded-full transition-transform duration-[170ms] ${
                          repeatYearly
                            ? 'translate-x-[17px] bg-ks-bg'
                            : 'translate-x-[2px] bg-ks-muted'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* Importance Rating (Strictly Gold Stars 1–5) */}
              <div className="mt-4 border-t border-ks-border pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-ks-muted">
                    {t('dateDetail.importanceLabel')}
                  </span>
                  <span className="text-[12px] font-medium text-amber-600 dark:text-amber-400">
                    {importance} / 5 · {getImportanceLabel(importance, language)}
                  </span>
                </div>
                <div
                  className="mt-2 flex items-center gap-1.5"
                  role="radiogroup"
                  aria-label={t('dateDetail.importanceRadioAria')}
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const active = starValue <= importance;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={importance === starValue}
                        aria-label={t('dateDetail.starAria', { value: starValue })}
                        onClick={() => setImportance(starValue)}
                        className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors duration-[170ms] ${
                          active
                            ? 'border-amber-400/45 bg-amber-400/[0.12]'
                            : 'border-ks-border bg-ks-chrome hover:border-ks-border-strong hover:bg-ks-surface-2'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 transition-colors duration-[170ms] ${
                            active
                              ? 'fill-amber-400 text-amber-600 dark:text-amber-400'
                              : 'text-ks-faint'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Location / Place */}
            <section className="rounded-xl border border-ks-border bg-ks-surface p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-ks-text">
                  <MapPin className="h-4 w-4 text-ks-accent-fg" />
                  <span>{t('dateDetail.locationHeading')}</span>
                </div>
                {safeLocationHref && (
                  <a
                    href={safeLocationHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-ks-accent-fg transition-colors duration-[170ms] hover:text-ks-accent-hover"
                  >
                    <span>
                      {t('dateDetail.openHost', { host: getDisplayHost(safeLocationHref) })}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cal-location-name"
                    className="mb-1 block text-[11px] text-ks-muted"
                  >
                    {t('dateDetail.locationNameLabel')}
                  </label>
                  <input
                    id="cal-location-name"
                    type="text"
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                    placeholder={t('dateDetail.locationNamePlaceholder')}
                    className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 text-[13px] text-ks-text placeholder-ks-faint focus:border-ks-accent focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cal-location-url"
                    className="mb-1 block text-[11px] text-ks-muted"
                  >
                    {t('dateDetail.locationUrlLabel')}
                  </label>
                  <input
                    id="cal-location-url"
                    type="url"
                    value={locationUrl}
                    onChange={(e) => setLocationUrl(e.target.value)}
                    placeholder={t('dateDetail.locationUrlPlaceholder')}
                    className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 text-[13px] text-ks-text placeholder-ks-faint focus:border-ks-accent focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* Description / Memories */}
            <section className="rounded-xl border border-ks-border bg-ks-surface p-5">
              <label
                htmlFor="cal-event-description"
                className="block text-[13px] font-semibold text-ks-text"
              >
                {t('dateDetail.descriptionLabel')}
              </label>
              <p className="mt-0.5 text-[12px] text-ks-subtle">
                {t('dateDetail.descriptionHint')}
              </p>
              <textarea
                id="cal-event-description"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('dateDetail.descriptionPlaceholder')}
                className="mt-3 w-full resize-y rounded-[6px] border border-ks-border bg-ks-chrome px-3 py-2.5 text-[13px] leading-relaxed text-ks-text placeholder-ks-faint focus:border-ks-accent focus:outline-none"
              />
            </section>

            {/* Images (Ctrl+V paste + upload + descriptions + Lightbox) */}
            <section className="rounded-xl border border-ks-border bg-ks-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-ks-text">
                  <ImagePlus className="h-4 w-4 text-ks-accent-fg" />
                  <span>{t('dateDetail.imagesHeading', { count: images.length })}</span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-ks-muted">
                  <ClipboardPaste className="h-3.5 w-3.5 text-ks-accent-fg" />
                  <span>{t('dateDetail.pasteHint')}</span>
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFiles(true);
                }}
                onDragLeave={() => setIsDraggingFiles(false)}
                onDrop={handleDropFiles}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.code === 'Enter' || e.code === 'Space') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition-colors duration-[170ms] ${
                  isDraggingFiles
                    ? 'border-ks-accent bg-ks-accent-soft'
                    : 'border-ks-border bg-ks-chrome hover:border-ks-border-strong hover:bg-ks-surface-2'
                }`}
              >
                <ImagePlus className="h-5 w-5 text-ks-accent-fg" />
                <span className="mt-1.5 text-[12px] font-medium text-ks-text-2">
                  {t('dateDetail.dropzonePrimary')}
                </span>
                <span className="mt-0.5 text-[11px] text-ks-subtle">
                  {t('dateDetail.dropzoneSecondary')}
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length > 0) void appendImageFiles(files);
                  e.target.value = '';
                }}
              />

              {/* Add image by URL */}
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="text"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.code === 'Enter') {
                      e.preventDefault();
                      void handleAddImageUrl();
                    }
                  }}
                  placeholder={t('common.imageUrlPlaceholder')}
                  className="h-8 min-w-0 flex-1 rounded-[6px] border border-ks-border bg-ks-chrome px-2.5 text-[12px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAddImageUrl()}
                  disabled={!imageUrlInput.trim() || isAddingImageUrl}
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3 text-[12px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isAddingImageUrl ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-ks-accent-fg" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5 text-ks-accent-fg" />
                  )}
                  <span>
                    {isAddingImageUrl
                      ? t('common.addingImageUrl')
                      : t('common.addByUrlButton')}
                  </span>
                </button>
              </div>

              {images.length > 0 && (
                <div className="mt-4 space-y-3">
                  {images.map((img, idx) => (
                    <div
                      key={img.id}
                      className="flex flex-col gap-3 rounded-lg border border-ks-border bg-ks-chrome p-3 sm:flex-row"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onOpenLightbox(
                            images,
                            idx,
                            title.trim() || t('dateDetail.defaultImageLightboxTitle')
                          )
                        }
                        title={t('dateDetail.openInLightboxTitle')}
                        className="group relative h-28 w-full shrink-0 overflow-hidden rounded-[6px] border border-ks-border bg-ks-bg sm:h-24 sm:w-32"
                      >
                        <img
                          src={img.dataUrl}
                          alt={
                            img.description ||
                            t('dateDetail.photoIndex', { index: idx + 1 })
                          }
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-[170ms] group-hover:scale-105"
                        />
                      </button>

                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] tabular-nums text-ks-subtle">
                            {t('dateDetail.photoIndex', { index: idx + 1 })}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) => prev.filter((item) => item.id !== img.id))
                            }
                            aria-label={t('dateDetail.removeImageAria')}
                            className="flex h-6 w-6 items-center justify-center rounded-[4px] text-ks-subtle transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-red-600 dark:hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <textarea
                          rows={2}
                          value={img.description ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setImages((prev) =>
                              prev.map((item) =>
                                item.id === img.id ? { ...item, description: val } : item
                              )
                            );
                          }}
                          placeholder={t('dateDetail.imageDescriptionPlaceholder')}
                          className="w-full resize-none rounded-[5px] border border-ks-border bg-ks-surface px-2.5 py-1.5 text-[12px] text-ks-text-2 placeholder-ks-faint focus:border-ks-accent focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* RIGHT COLUMN: Reminders, Tags, Linked Items */}
          <div className="space-y-5">
            {/* Reminder Thresholds */}
            <section className="rounded-xl border border-ks-border bg-ks-surface p-4">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ks-text">
                <Bell className="h-4 w-4 text-ks-accent-fg" />
                <span>{t('dateDetail.remindersHeading')}</span>
              </div>
              <p className="mt-1 text-[12px] text-ks-subtle">
                {t('dateDetail.remindersHint')}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {ALL_REMINDER_DAY_OPTIONS.map((daysOpt) => {
                  const isActive = reminderDays.includes(daysOpt);
                  return (
                    <button
                      key={daysOpt}
                      type="button"
                      onClick={() => handleToggleReminderDay(daysOpt)}
                      className={`flex h-7 items-center gap-1.5 rounded-[6px] border px-2.5 text-[12px] font-medium transition-colors duration-[170ms] ${
                        isActive
                          ? 'border-ks-accent-border bg-ks-accent-soft text-ks-accent-fg'
                          : 'border-ks-border bg-ks-chrome text-ks-muted hover:border-ks-border-strong hover:text-ks-text'
                      }`}
                    >
                      {isActive && <Check className="h-3 w-3" />}
                      <span className="whitespace-nowrap">
                        {getReminderChipLabel(daysOpt, language)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {nextOccurrenceInfo && (
                <div className="mt-3 border-t border-ks-border pt-2.5 text-[11px] text-ks-muted">
                  {nextOccurrenceInfo.daysUntil < 0 ? (
                    <span className="text-ks-subtle">
                      {t('dateDetail.pastDateWarning', {
                        relative: formatDaysRemaining(nextOccurrenceInfo.daysUntil, language),
                      })}
                    </span>
                  ) : (
                    <span>
                      {t('dateDetail.nextOccurrenceLabel')}{' '}
                      <strong className="font-medium text-ks-text">
                        {formatFullDate(nextOccurrenceInfo.occurrenceDate, language).dateLabel}
                      </strong>{' '}
                      <span className="font-mono tabular-nums text-ks-accent-fg">
                        ({formatDaysRemaining(nextOccurrenceInfo.daysUntil, language)})
                      </span>
                    </span>
                  )}
                </div>
              )}
            </section>

            {/* Colored Tags */}
            <section className="rounded-xl border border-ks-border bg-ks-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-ks-text">
                  <TagIcon className="h-4 w-4 text-ks-accent-fg" />
                  <span>{t('dateDetail.tagsHeading')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewTagForm((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ks-accent-fg hover:text-ks-accent-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t('dateDetail.newTag')}</span>
                </button>
              </div>

              {showNewTagForm && (
                <div className="mt-3 space-y-2.5 rounded-lg border border-ks-border bg-ks-chrome p-3">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.code === 'Enter') {
                        e.preventDefault();
                        void handleCreateInlineTag();
                      }
                    }}
                    placeholder={t('dateDetail.newTagPlaceholder')}
                    className="h-8 w-full rounded-[5px] border border-ks-border bg-ks-surface px-2.5 text-[12px] text-ks-text placeholder-ks-faint focus:border-ks-accent focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TAG_COLOR_PALETTE.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewTagColor(hex)}
                        aria-label={t('common.chooseColorAria', { hex })}
                        className={`h-5 w-5 rounded-full transition-transform duration-[170ms] ${
                          newTagColor === hex
                            ? 'scale-110 ring-2 ring-ks-text ring-offset-1 ring-offset-ks-chrome'
                            : 'opacity-75 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowNewTagForm(false)}
                      className="h-7 rounded-[5px] border border-ks-border bg-ks-surface-2 px-2.5 text-[11px] text-ks-muted hover:text-ks-text"
                    >
                      {t('common.cancel')}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCreateInlineTag()}
                      className="h-7 rounded-[5px] bg-ks-accent px-2.5 text-[11px] font-semibold text-ks-accent-text hover:bg-ks-accent-hover"
                    >
                      {t('common.create')}
                    </button>
                  </div>
                </div>
              )}

              {tags.length === 0 ? (
                <p className="mt-2.5 text-[12px] text-ks-subtle">
                  {t('dateDetail.noTagsHint')}
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const selected = tagIds.includes(tag.id);
                    return (
                      <div
                        key={tag.id}
                        className={`group inline-flex items-center rounded-[6px] border transition-colors duration-[170ms] ${
                          selected
                            ? 'border-ks-border-strong bg-ks-surface-3 text-ks-text'
                            : 'border-ks-border bg-ks-chrome text-ks-muted hover:border-ks-border-strong'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleTag(tag.id)}
                          className="flex h-7 items-center gap-1.5 pl-2.5 pr-1.5 text-[12px]"
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: tag.color }}
                          />
                          <span>{tag.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteTag(tag)}
                          aria-label={t('dateDetail.deleteTagAria', { name: tag.name })}
                          title={t('dateDetail.deleteTagTitle')}
                          className="flex h-7 w-6 items-center justify-center rounded-r-[5px] text-ks-faint opacity-70 transition-colors duration-[170ms] hover:text-red-600 dark:hover:text-red-400 hover:opacity-100"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Linked Gift / Note Items */}
            <section className="rounded-xl border border-ks-border bg-ks-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-ks-text">
                  <Gift className="h-4 w-4 text-ks-accent-fg" />
                  <span>{t('dateDetail.linkedItemsHeading')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowItemPicker((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ks-accent-fg hover:text-ks-accent-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>
                    {showItemPicker ? t('dateDetail.hidePicker') : t('dateDetail.chooseItems')}
                  </span>
                </button>
              </div>

              {/* Linked Mini-Cards */}
              {linkedItems.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {linkedItems.map((item) => {
                    const thumb = item.images[0]?.dataUrl ?? item.imageDataUrl;
                    return (
                      <div
                        key={item.id}
                        className="flex items-center gap-2.5 rounded-lg border border-ks-border bg-ks-chrome p-2 transition-colors duration-[170ms] hover:border-ks-border-strong"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenItem(item)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[6px] border border-ks-border bg-ks-surface-2">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-ks-faint">
                                <Gift className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[12px] font-medium text-ks-text">
                              {item.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ks-muted">
                              {item.price && (
                                <span className="font-mono tabular-nums">{item.price}</span>
                              )}
                              {item.isOwned && (
                                <span className="text-ks-accent-fg">
                                  {t('dateDetail.ownedCheck')}
                                </span>
                              )}
                              {!item.price && !item.isOwned && (
                                <span className="text-ks-subtle">
                                  {t('dateDetail.openItemHint')}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleLinkedItem(item.id)}
                          aria-label={t('dateDetail.unlinkItemAria', { title: item.title })}
                          title={t('dateDetail.unlinkItemTitle')}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] text-ks-subtle transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2.5 text-[12px] text-ks-subtle">
                  {t('dateDetail.linkedItemsEmpty', { name: person.name })}
                </p>
              )}

              {/* Searchable Library Picker */}
              {showItemPicker && (
                <div className="mt-3 rounded-lg border border-ks-border bg-ks-chrome p-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-ks-subtle" />
                    <input
                      type="text"
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder={t('dateDetail.searchLibraryPlaceholder')}
                      className="h-8 w-full rounded-[5px] border border-ks-border bg-ks-surface pr-2.5 pl-8 text-[12px] text-ks-text placeholder-ks-faint focus:border-ks-accent focus:outline-none"
                    />
                  </div>

                  <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                    {filteredPickerItems.length === 0 ? (
                      <div className="py-3 text-center text-[11px] text-ks-subtle">
                        {t('dateDetail.noItemsFound')}
                      </div>
                    ) : (
                      filteredPickerItems.map((item) => {
                        const isLinked = linkedItemIds.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => handleToggleLinkedItem(item.id)}
                            className={`flex w-full items-center justify-between gap-2 rounded-[5px] px-2 py-1.5 text-left text-[12px] transition-colors duration-[170ms] ${
                              isLinked
                                ? 'bg-ks-accent-soft text-ks-text'
                                : 'text-ks-text-2 hover:bg-ks-surface-2'
                            }`}
                          >
                            <span className="truncate">{item.title}</span>
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border ${
                                isLinked
                                  ? 'border-ks-accent bg-ks-accent text-ks-accent-text'
                                  : 'border-ks-border-strong'
                              }`}
                            >
                              {isLinked && <Check className="h-3 w-3" />}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </form>
  );
}
