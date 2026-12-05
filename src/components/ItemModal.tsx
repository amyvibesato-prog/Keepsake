import {
  Check,
  ClipboardPaste,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Maximize2,
  Plus,
  Star,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ItemInput, TagInput } from '../hooks/useKeepsakeStore';
import { useI18n } from '../i18n/useI18n';
import {
  TAG_COLOR_PALETTE,
  type Category,
  type Item,
  type ItemImage,
  type ItemLink,
  type Tag,
} from '../types/models';
import { formatShortDate, todayIsoDate } from '../utils/date';
import { generateId } from '../utils/id';
import { fileToDataUrl, validateAndLoadImageUrl } from '../utils/image';
import { getDisplayHost, normalizeExternalUrl } from '../utils/url';
import { CustomSelect, type SelectOption } from './CustomSelect';

interface ItemModalProps {
  isOpen: boolean;
  item?: Item | null;
  defaultCategoryId?: string | null;
  categories: Category[];
  tags: Tag[];
  isLightboxOpen: boolean;
  onClose: () => void;
  onSave: (input: ItemInput) => Promise<void> | void;
  onCreateTag: (input: TagInput) => Promise<Tag | null>;
  onRequestDeleteTag?: (tag: Tag) => void;
  onRequestDelete?: (item: Item) => void;
  onOpenLightbox: (images: ItemImage[], index: number, title?: string) => void;
  onNotify?: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export function ItemModal({
  isOpen,
  item,
  defaultCategoryId = null,
  categories,
  tags,
  isLightboxOpen,
  onClose,
  onSave,
  onCreateTag,
  onRequestDeleteTag,
  onRequestDelete,
  onOpenLightbox,
  onNotify,
}: ItemModalProps) {
  const { language, t } = useI18n();
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [note, setNote] = useState('');
  const [images, setImages] = useState<ItemImage[]>([]);
  const [links, setLinks] = useState<ItemLink[]>([]);
  const [loveLevel, setLoveLevel] = useState(0);
  const [fireLevel, setFireLevel] = useState(0);
  const [isTaboo, setIsTaboo] = useState(false);
  const [isMaybe, setIsMaybe] = useState(false);
  const [price, setPrice] = useState('');
  const [isOwned, setIsOwned] = useState(false);
  const [mentionedDate, setMentionedDate] = useState(todayIsoDate());
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);

  // Inline link composer
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');

  // Inline new tag composer
  const [showNewTag, setShowNewTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');
  const [newTagColor, setNewTagColor] = useState(TAG_COLOR_PALETTE[0]);

  const [isDragging, setIsDragging] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isAddingImageUrl, setIsAddingImageUrl] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  const categoryOptions: SelectOption[] = useMemo(() => {
    const options: SelectOption[] = [{ value: '', label: t('itemModal.uncategorized') }];
    const topLevel = categories.filter((c) => c.parentId === null);

    for (const parent of topLevel) {
      options.push({
        value: parent.id,
        label: parent.name,
      });
      const children = categories.filter((c) => c.parentId === parent.id);
      for (const child of children) {
        options.push({
          value: child.id,
          label: child.name,
          hint: parent.name,
          indented: true,
        });
      }
    }
    return options;
  }, [categories, t]);

  useEffect(() => {
    if (!isOpen) return;
    if (item) {
      setTitle(item.title);
      setCategoryId(item.categoryId);
      setNote(item.note);
      setImages(item.images.map((img) => ({ ...img })));
      setLinks(item.links.map((lnk) => ({ ...lnk })));
      setLoveLevel(item.loveLevel);
      setFireLevel(item.fireLevel);
      setIsTaboo(item.isTaboo);
      setIsMaybe(item.isMaybe);
      setPrice(item.price ?? '');
      setIsOwned(item.isOwned);
      setMentionedDate(item.mentionedDate || todayIsoDate());
      setSelectedTagIds([...item.tagIds]);
    } else {
      setTitle('');
      setCategoryId(defaultCategoryId ?? categories[0]?.id ?? '');
      setNote('');
      setImages([]);
      setLinks([]);
      setLoveLevel(0);
      setFireLevel(0);
      setIsTaboo(false);
      setIsMaybe(false);
      setPrice('');
      setIsOwned(false);
      setMentionedDate(todayIsoDate());
      setSelectedTagIds([]);
    }
    setNewLinkUrl('');
    setNewLinkLabel('');
    setShowNewTag(false);
    setNewTagName('');
    setNewTagColor(TAG_COLOR_PALETTE[0]);

    const timer = window.setTimeout(() => titleInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
  }, [isOpen, item, defaultCategoryId, categories]);

  // Prune any selected tag IDs that were deleted while the modal stayed open
  useEffect(() => {
    const validIds = new Set(tags.map((tag) => tag.id));
    setSelectedTagIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [tags]);

  // Escape to close (ignored while Lightbox is open above)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !isLightboxOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isLightboxOpen, onClose]);

  const appendImageFiles = useCallback(
    async (files: File[], fromClipboard = false) => {
      const imageFiles = files.filter((f) => f.type.startsWith('image/'));
      if (imageFiles.length === 0) {
        if (!fromClipboard) {
          onNotify?.(t('itemModal.invalidImageFile'), 'error');
        }
        return;
      }

      const added: ItemImage[] = [];
      for (const file of imageFiles) {
        try {
          const dataUrl = await fileToDataUrl(file, language);
          added.push({
            id: generateId('img'),
            dataUrl,
            description: '',
          });
        } catch (err) {
          onNotify?.(
            err instanceof Error ? err.message : t('itemModal.imageProcessError'),
            'error'
          );
        }
      }

      if (added.length > 0) {
        setImages((prev) => [...prev, ...added]);
        if (fromClipboard) {
          onNotify?.(
            added.length === 1
              ? t('itemModal.pastedSingle')
              : t('itemModal.pastedMultiple', { count: added.length }),
            'success'
          );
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
      onNotify?.(
        err instanceof Error ? err.message : t('errors.imageUrlLoadFailed'),
        'error'
      );
    } finally {
      setIsAddingImageUrl(false);
    }
  };

  // Ctrl+V clipboard image paste listener active while ItemModal is open
  useEffect(() => {
    if (!isOpen) return;

    const onPaste = (event: ClipboardEvent) => {
      const clipboardItems = event.clipboardData?.items;
      if (!clipboardItems || clipboardItems.length === 0) return;

      const pastedFiles: File[] = [];
      for (let i = 0; i < clipboardItems.length; i++) {
        const entry = clipboardItems[i];
        if (entry.type.startsWith('image/')) {
          const file = entry.getAsFile();
          if (file) pastedFiles.push(file);
        }
      }

      if (pastedFiles.length > 0) {
        event.preventDefault();
        void appendImageFiles(pastedFiles, true);
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [isOpen, appendImageFiles]);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      await appendImageFiles(files);
    }
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      await appendImageFiles(files);
    }
  };

  const updateImageDescription = (id: string, description: string) => {
    setImages((prev) =>
      prev.map((img) => (img.id === id ? { ...img, description } : img))
    );
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const makePrimaryImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (!target) return prev;
      return [target, ...prev.filter((img) => img.id !== id)];
    });
  };

  // Links handlers
  const handleAddLink = () => {
    const normalized = normalizeExternalUrl(newLinkUrl);
    if (!normalized) {
      onNotify?.(t('itemModal.invalidLinkError'), 'error');
      return;
    }
    setLinks((prev) => [
      ...prev,
      {
        id: generateId('lnk'),
        url: normalized,
        label: newLinkLabel.trim() || undefined,
      },
    ]);
    setNewLinkUrl('');
    setNewLinkLabel('');
  };

  const removeLink = (id: string) => {
    setLinks((prev) => prev.filter((l) => l.id !== id));
  };

  // Reaction handlers (💔 Taboo is mutually exclusive with ❤️ / 🔥 / 🤍)
  const handleSetLove = (level: number) => {
    const next = loveLevel === level ? 0 : level;
    setLoveLevel(next);
    if (next > 0) setIsTaboo(false);
  };

  const handleSetFire = (level: number) => {
    const next = fireLevel === level ? 0 : level;
    setFireLevel(next);
    if (next > 0) setIsTaboo(false);
  };

  const handleToggleMaybe = () => {
    const next = !isMaybe;
    setIsMaybe(next);
    if (next) setIsTaboo(false);
  };

  const handleToggleTaboo = () => {
    const next = !isTaboo;
    setIsTaboo(next);
    if (next) {
      setLoveLevel(0);
      setFireLevel(0);
      setIsMaybe(false);
    }
  };

  // Tag handlers
  const toggleTagSelection = (tagId: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev.filter((id) => id !== tagId) : [...prev, tagId]
    );
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim()) return;
    const created = await onCreateTag({
      name: newTagName.trim(),
      color: newTagColor,
    });
    if (created) {
      setSelectedTagIds((prev) =>
        prev.includes(created.id) ? prev : [...prev, created.id]
      );
      setNewTagName('');
      setShowNewTag(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);
    try {
      await onSave({
        id: item?.id,
        title: title.trim(),
        categoryId,
        note,
        images,
        links,
        loveLevel: isTaboo ? 0 : loveLevel,
        fireLevel: isTaboo ? 0 : fireLevel,
        isTaboo,
        isMaybe: isTaboo ? false : isMaybe,
        price: price.trim() || undefined,
        isOwned,
        mentionedDate: mentionedDate || todayIsoDate(),
        tagIds: selectedTagIds,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[850] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="item-modal-title"
        className={`flex max-h-[92vh] w-full max-w-[700px] flex-col rounded-[8px] border bg-ks-surface ${
          isTaboo ? 'border-rose-500/45' : 'border-ks-border'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-ks-border px-5 py-3.5">
          <div>
            <h2 id="item-modal-title" className="text-[15px] font-semibold text-ks-text">
              {item ? t('itemModal.editTitle') : t('itemModal.newTitle')}
            </h2>
            {item && (
              <p className="mt-0.5 font-mono text-[11px] text-ks-subtle">
                {t('itemModal.updatedAt', {
                  date: formatShortDate(item.updatedAt, language),
                })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
            {/* Title & Category Row */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label
                  htmlFor="item-title-input"
                  className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                >
                  {t('itemModal.titleLabel')} <span className="text-ks-accent-fg">*</span>
                </label>
                <input
                  ref={titleInputRef}
                  id="item-title-input"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t('itemModal.titlePlaceholder')}
                  className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 text-[13px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                />
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="item-category-select"
                  className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                >
                  {t('itemModal.categoryLabel')}
                </label>
                <CustomSelect
                  id="item-category-select"
                  value={categoryId}
                  onChange={setCategoryId}
                  options={categoryOptions}
                  placeholder={t('itemModal.categoryPlaceholder')}
                />
              </div>
            </div>

            {/* Price, Mentioned Date, Owned Status Row */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label
                  htmlFor="item-price-input"
                  className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                >
                  {t('itemModal.priceLabel')}
                </label>
                <input
                  id="item-price-input"
                  type="text"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder={t('itemModal.pricePlaceholder')}
                  className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 font-mono text-[12px] text-ks-text placeholder:font-sans placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="item-date-input"
                  className="mb-1.5 block text-[12px] font-medium text-ks-muted"
                >
                  {t('itemModal.mentionedDateLabel')}
                </label>
                <input
                  id="item-date-input"
                  type="date"
                  value={mentionedDate}
                  onChange={(e) => setMentionedDate(e.target.value)}
                  className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-chrome px-3 font-mono text-[12px] text-ks-text focus:border-ks-accent focus:outline-none"
                />
              </div>

              <div className="flex flex-col justify-end sm:col-span-4">
                <button
                  type="button"
                  onClick={() => setIsOwned((prev) => !prev)}
                  aria-pressed={isOwned}
                  className={`flex h-9 w-full items-center justify-center gap-2 rounded-[6px] border px-3 text-[12px] font-medium transition-colors duration-[170ms] ${
                    isOwned
                      ? 'border-ks-accent/[0.55] bg-ks-accent-soft text-ks-accent-fg'
                      : 'border-ks-border bg-ks-chrome text-ks-muted hover:border-ks-border-strong hover:text-ks-text'
                  }`}
                >
                  <Check className={`h-3.5 w-3.5 ${isOwned ? 'opacity-100' : 'opacity-40'}`} />
                  <span className="whitespace-nowrap">{t('itemModal.ownedButton')}</span>
                </button>
              </div>
            </div>

            {/* 4-Type Reaction Selector */}
            <div className="rounded-[6px] border border-ks-border bg-ks-chrome p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-ks-muted">
                  {t('itemModal.reactionHeading')}
                </span>
                {isTaboo && (
                  <span className="text-[11px] font-medium text-rose-400">
                    {t('itemModal.tabooHint')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* ❤️ Love level 0..5 */}
                <div className="flex items-center justify-between gap-2 rounded-[6px] border border-ks-border bg-ks-surface px-3 py-2">
                  <span className="text-[12px] text-ks-text-2">{t('itemModal.loveLabel')}</span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((lvl) => {
                      const active = !isTaboo && loveLevel >= lvl;
                      const label = t('itemModal.loveAria', { level: lvl });
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => handleSetLove(lvl)}
                          title={label}
                          aria-label={label}
                          className={`flex h-6 w-6 items-center justify-center rounded-[4px] text-[14px] transition-all duration-[140ms] hover:bg-ks-surface-3 ${
                            active ? 'scale-105 opacity-100' : 'grayscale opacity-30 hover:opacity-65'
                          }`}
                        >
                          ❤️
                        </button>
                      );
                    })}
                    <span className="ml-1 w-5 text-right font-mono text-[11px] tabular-nums text-ks-subtle">
                      {isTaboo ? 0 : loveLevel}
                    </span>
                  </div>
                </div>

                {/* 🔥 Fire level 0..5 */}
                <div className="flex items-center justify-between gap-2 rounded-[6px] border border-ks-border bg-ks-surface px-3 py-2">
                  <span className="text-[12px] text-ks-text-2">{t('itemModal.fireLabel')}</span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((lvl) => {
                      const active = !isTaboo && fireLevel >= lvl;
                      const label = t('itemModal.fireAria', { level: lvl });
                      return (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => handleSetFire(lvl)}
                          title={label}
                          aria-label={label}
                          className={`flex h-6 w-6 items-center justify-center rounded-[4px] text-[14px] transition-all duration-[140ms] hover:bg-ks-surface-3 ${
                            active ? 'scale-105 opacity-100' : 'grayscale opacity-30 hover:opacity-65'
                          }`}
                        >
                          🔥
                        </button>
                      );
                    })}
                    <span className="ml-1 w-5 text-right font-mono text-[11px] tabular-nums text-ks-subtle">
                      {isTaboo ? 0 : fireLevel}
                    </span>
                  </div>
                </div>
              </div>

              {/* 🤍 Maybe & 💔 Taboo toggles */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMaybe}
                  aria-pressed={isMaybe}
                  className={`flex h-8 items-center gap-1.5 rounded-[6px] border px-3 text-[12px] font-medium transition-colors duration-[170ms] ${
                    isMaybe
                      ? 'border-ks-border-strong bg-ks-surface-3 text-ks-text'
                      : 'border-ks-border bg-ks-surface text-ks-muted hover:border-ks-border-strong hover:text-ks-text'
                  }`}
                >
                  <span>🤍</span>
                  <span>{t('itemModal.maybeButton')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleTaboo}
                  aria-pressed={isTaboo}
                  className={`flex h-8 items-center gap-1.5 rounded-[6px] border px-3 text-[12px] font-medium transition-colors duration-[170ms] ${
                    isTaboo
                      ? 'border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                      : 'border-ks-border bg-ks-surface text-ks-muted hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-300'
                  }`}
                >
                  <span>💔</span>
                  <span>{t('itemModal.tabooButton')}</span>
                </button>
              </div>
            </div>

            {/* Colored Tags Multi-Selector + Inline Tag Creator */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-ks-muted">
                  <TagIcon className="h-3.5 w-3.5" />
                  <span>{t('itemModal.tagsLabel')}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewTag((prev) => !prev)}
                  className="flex h-6 items-center gap-1 rounded-[4px] border border-ks-border bg-ks-surface-2 px-2 text-[11px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
                >
                  <Plus className="h-3 w-3 text-ks-accent-fg" />
                  <span>{t('itemModal.newTag')}</span>
                </button>
              </div>

              {showNewTag && (
                <div className="mb-2.5 space-y-2.5 rounded-[6px] border border-ks-border bg-ks-chrome p-3">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.code === 'Enter') {
                          e.preventDefault();
                          void handleCreateTag();
                        }
                      }}
                      placeholder={t('itemModal.newTagPlaceholder')}
                      className="h-8 flex-1 rounded-[5px] border border-ks-border bg-ks-surface px-2.5 text-[12px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!newTagName.trim()}
                      onClick={() => void handleCreateTag()}
                      className="h-8 rounded-[5px] bg-ks-accent px-3 text-[12px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover disabled:opacity-40"
                    >
                      {t('common.create')}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {TAG_COLOR_PALETTE.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setNewTagColor(hex)}
                        aria-label={t('common.chooseColorAria', { hex })}
                        style={{ backgroundColor: hex }}
                        className={`h-5 w-5 rounded-[4px] transition-transform duration-[140ms] ${
                          newTagColor === hex
                            ? 'scale-110 ring-2 ring-ks-text ring-offset-1 ring-offset-ks-chrome'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {tags.length === 0 ? (
                <p className="text-[12px] text-ks-subtle">{t('itemModal.noTagsHint')}</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {tags.map((tag) => {
                    const active = selectedTagIds.includes(tag.id);
                    return (
                      <div
                        key={tag.id}
                        style={{
                          borderColor: active ? `${tag.color}99` : 'var(--ks-border)',
                          backgroundColor: active ? `${tag.color}22` : 'var(--ks-chrome)',
                        }}
                        className="group/tag flex items-center rounded-[5px] border transition-colors duration-[170ms]"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTagSelection(tag.id)}
                          aria-pressed={active}
                          className="flex h-7 items-center gap-1.5 px-2.5 text-[12px] font-medium"
                          style={{ color: active ? 'var(--ks-text)' : 'var(--ks-muted)' }}
                        >
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: tag.color }}
                            className="h-2 w-2 shrink-0 rounded-[2px]"
                          />
                          <span>{tag.name}</span>
                        </button>
                        {onRequestDeleteTag && (
                          <button
                            type="button"
                            onClick={() => onRequestDeleteTag(tag)}
                            title={t('itemModal.deleteTagTitle', { name: tag.name })}
                            aria-label={t('itemModal.deleteTagAria', { name: tag.name })}
                            className="mr-1 flex h-5 w-5 items-center justify-center rounded-[3px] text-ks-subtle opacity-60 transition-colors duration-[140ms] hover:bg-red-500/20 hover:text-red-600 dark:hover:text-red-400 hover:opacity-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Multi-Image Upload + Ctrl+V Paste + Per-Image Descriptions */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-medium text-ks-muted">
                  {t('itemModal.imagesHeading', { count: images.length })}
                </span>
                <span className="flex items-center gap-1 font-mono text-[11px] text-ks-subtle">
                  <ClipboardPaste className="h-3 w-3 text-ks-accent-fg" />
                  <span>{t('itemModal.pasteHint')}</span>
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Existing attached images */}
              {images.length > 0 && (
                <div className="mb-2.5 space-y-2">
                  {images.map((img, idx) => (
                    <div
                      key={img.id}
                      className="flex items-start gap-3 rounded-[6px] border border-ks-border bg-ks-chrome p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenLightbox(images, idx, title || item?.title)}
                        title={t('itemModal.openFullSizeTitle')}
                        className="group/thumb relative h-20 w-24 shrink-0 overflow-hidden rounded-[4px] border border-ks-border bg-ks-surface"
                      >
                        <img
                          src={img.dataUrl}
                          alt={
                            img.description ||
                            t('lightbox.imageIndexAria', { index: idx + 1 })
                          }
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition-opacity duration-[140ms] group-hover/thumb:opacity-100">
                          <Maximize2 className="h-4 w-4 text-white" />
                        </span>
                        {idx === 0 && (
                          <span className="absolute left-1 top-1 rounded-[3px] bg-ks-badge-bg px-1 py-0.5 font-mono text-[9px] text-ks-accent-fg">
                            {t('itemModal.coverBadge')}
                          </span>
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <textarea
                          rows={2}
                          value={img.description ?? ''}
                          onChange={(e) => updateImageDescription(img.id, e.target.value)}
                          placeholder={t('itemModal.imageDescriptionPlaceholder')}
                          className="w-full resize-none rounded-[5px] border border-ks-border bg-ks-surface px-2.5 py-1.5 text-[12px] leading-snug text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-ks-subtle">
                            {t('dateDetail.photoIndex', {
                              index: idx + 1,
                              total: images.length,
                            })}
                          </span>
                          <div className="flex items-center gap-1">
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => makePrimaryImage(img.id)}
                                className="flex h-6 items-center gap-1 rounded-[4px] border border-ks-border bg-ks-surface-2 px-2 text-[11px] text-ks-muted transition-colors duration-[140ms] hover:border-ks-border-strong hover:text-ks-text"
                              >
                                <Star className="h-3 w-3 text-ks-accent-fg" />
                                <span>{t('itemModal.makeCover')}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeImage(img.id)}
                              title={t('itemModal.deletePhotoTitle')}
                              aria-label={t('itemModal.deletePhotoTitle')}
                              className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-ks-border bg-ks-surface-2 text-ks-muted transition-colors duration-[140ms] hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Dropzone / Add More Button */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.code === 'Enter' || e.code === 'Space') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[6px] border border-dashed transition-colors duration-[170ms] ${
                  images.length > 0 ? 'py-3.5' : 'py-6'
                } ${
                  isDragging
                    ? 'border-ks-accent bg-ks-accent-soft text-ks-text'
                    : 'border-ks-border bg-ks-chrome text-ks-muted hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text'
                }`}
              >
                <ImagePlus className="h-5 w-5 text-ks-accent-fg" />
                <div className="text-[12px] font-medium">
                  {images.length > 0
                    ? t('itemModal.dropzoneAddMore')
                    : t('itemModal.dropzoneEmpty')}
                </div>
              </div>

              {/* Add image by URL */}
              <div className="mt-2 flex items-center gap-2">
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
            </div>

            {/* Links Section */}
            <div>
              <span className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-ks-muted">
                <Link2 className="h-3.5 w-3.5" />
                <span>{t('itemModal.linksHeading', { count: links.length })}</span>
              </span>

              {links.length > 0 && (
                <div className="mb-2 divide-y divide-ks-border rounded-[6px] border border-ks-border bg-ks-chrome">
                  {links.map((lnk) => (
                    <div
                      key={lnk.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-[12px]"
                    >
                      <a
                        href={lnk.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-ks-accent-fg hover:text-ks-accent-hover hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate font-medium">
                          {lnk.label || getDisplayHost(lnk.url)}
                        </span>
                        {lnk.label && (
                          <span className="hidden truncate font-mono text-[11px] text-ks-subtle sm:inline">
                            ({getDisplayHost(lnk.url)})
                          </span>
                        )}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeLink(lnk.id)}
                        aria-label={t('itemModal.deleteLinkAria')}
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] text-ks-subtle transition-colors duration-[140ms] hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.code === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder="https://..."
                  className="h-8 flex-1 rounded-[6px] border border-ks-border bg-ks-chrome px-2.5 font-mono text-[12px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
                />
                <input
                  type="text"
                  value={newLinkLabel}
                  onChange={(e) => setNewLinkLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.code === 'Enter') {
                      e.preventDefault();
                      handleAddLink();
                    }
                  }}
                  placeholder={t('itemModal.linkLabelPlaceholder')}
                  className="h-8 rounded-[6px] border border-ks-border bg-ks-chrome px-2.5 text-[12px] text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none sm:w-44"
                />
                <button
                  type="button"
                  onClick={handleAddLink}
                  disabled={!newLinkUrl.trim()}
                  className="flex h-8 shrink-0 items-center justify-center gap-1 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3 text-[12px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5 text-ks-accent-fg" />
                  <span>{t('common.add')}</span>
                </button>
              </div>
            </div>

            {/* Note */}
            <div>
              <label
                htmlFor="item-note-input"
                className="mb-1.5 block text-[12px] font-medium text-ks-muted"
              >
                {t('itemModal.noteLabel')}
              </label>
              <textarea
                id="item-note-input"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('itemModal.notePlaceholder')}
                className="w-full resize-y rounded-[6px] border border-ks-border bg-ks-chrome px-3 py-2 text-[13px] leading-relaxed text-ks-text placeholder:text-ks-faint focus:border-ks-accent focus:outline-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 rounded-b-[8px] border-t border-ks-border bg-ks-chrome px-5 py-3">
            <div>
              {item && onRequestDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestDelete(item);
                  }}
                  className="flex h-8 items-center gap-1.5 rounded-[6px] border border-transparent px-2.5 text-[12px] font-medium text-red-600 transition-colors duration-[170ms] hover:border-red-500/30 hover:bg-red-500/10 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t('itemModal.deleteItem')}</span>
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
                {item ? t('common.saveChanges') : t('itemModal.addItem')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
