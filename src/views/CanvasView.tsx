import {
  AlignJustify,
  Check,
  Image as ImageIcon,
  Images,
  LayoutGrid,
  Link2,
  Pencil,
  Plus,
  Search,
  Tag as TagIcon,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type RefObject } from 'react';
import { CategoryBar } from '../components/CategoryBar';
import type { TopRowInput } from '../hooks/useKeepsakeStore';
import type { TranslationKey } from '../i18n/types';
import { useI18n } from '../i18n/useI18n';
import type { Category, Item, ItemImage, Tag, TopTierRow, ViewMode } from '../types/models';
import { formatIsoDateShort, pluralizeByLang } from '../utils/date';
import { TopsView } from './TopsView';

export type OwnedFilterMode = 'all' | 'active' | 'owned';

interface CanvasViewProps {
  categories: Category[];
  tags: Tag[];
  items: Item[];
  topRows: TopTierRow[];
  selectedCategoryId: string | null;
  expandedParentId: string | null;
  selectedTagIds: string[];
  ownedFilter: OwnedFilterMode;
  tabooOnly: boolean;
  searchQuery: string;
  viewMode: ViewMode;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onViewModeChange: (mode: ViewMode) => void;
  onSelectCategory: (categoryId: string | null) => void;
  onToggleTagFilter: (tagId: string) => void;
  onOwnedFilterChange: (mode: OwnedFilterMode) => void;
  onToggleTabooOnly: () => void;
  onResetFilters: () => void;
  onAddCategory: (parentId?: string | null) => void;
  onEditCategory: (category: Category) => void;
  onTogglePinCategory: (categoryId: string) => void;
  onRequestClearCategory: (category: Category) => void;
  onRequestDeleteCategory: (category: Category) => void;
  onAddItem: () => void;
  onOpenItem: (item: Item) => void;
  onOpenLightbox: (images: ItemImage[], index: number, item: Item) => void;
  onToggleItemOwned: (itemId: string) => void;
  onRequestDeleteItem: (item: Item) => void;
  onAddTopRow: (scopeCategoryId: string | null) => void;
  onEditTopRow: (row: TopTierRow) => void;
  onQuickSaveTopRow: (input: TopRowInput) => Promise<void> | void;
  onCreateDefaultTopRows: (scopeCategoryId: string | null) => Promise<void> | void;
  onReorderTopRow: (
    rowId: string,
    direction: 'up' | 'down',
    scopeCategoryId: string | null
  ) => void;
  onRequestDeleteTopRow: (row: TopTierRow) => void;
  onMoveItemInTops: (
    itemId: string,
    targetRowId: string | null,
    targetIndex: number,
    scopeCategoryId: string | null
  ) => void;
}

const VIEW_MODES: { id: ViewMode; labelKey: TranslationKey; icon: typeof LayoutGrid }[] = [
  { id: 'card', labelKey: 'canvas.viewCard', icon: LayoutGrid },
  { id: 'image-only', labelKey: 'canvas.viewImageOnly', icon: ImageIcon },
  { id: 'title-only', labelKey: 'canvas.viewTitleOnly', icon: AlignJustify },
];

export function CanvasView({
  categories,
  tags,
  items,
  topRows,
  selectedCategoryId,
  expandedParentId,
  selectedTagIds,
  ownedFilter,
  tabooOnly,
  searchQuery,
  viewMode,
  searchInputRef,
  onSearchChange,
  onViewModeChange,
  onSelectCategory,
  onToggleTagFilter,
  onOwnedFilterChange,
  onToggleTabooOnly,
  onResetFilters,
  onAddCategory,
  onEditCategory,
  onTogglePinCategory,
  onRequestClearCategory,
  onRequestDeleteCategory,
  onAddItem,
  onOpenItem,
  onOpenLightbox,
  onToggleItemOwned,
  onRequestDeleteItem,
  onAddTopRow,
  onEditTopRow,
  onQuickSaveTopRow,
  onCreateDefaultTopRows,
  onReorderTopRow,
  onRequestDeleteTopRow,
  onMoveItemInTops,
}: CanvasViewProps) {
  const { language, t } = useI18n();
  const [topsCategoryAsGrid, setTopsCategoryAsGrid] = useState(false);

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  const selectedCategory = selectedCategoryId ? categoryMap.get(selectedCategoryId) ?? null : null;
  const isTopsTemplateCategory = selectedCategory?.template === 'tops';

  // Default back to Tops mode whenever switching to a different category
  useEffect(() => {
    setTopsCategoryAsGrid(false);
  }, [selectedCategoryId]);

  const showScopedTopsBoard = Boolean(isTopsTemplateCategory && !topsCategoryAsGrid);

  const scopedTopRows = useMemo(
    () =>
      selectedCategory
        ? topRows.filter((r) => r.categoryId === selectedCategory.id)
        : [],
    [topRows, selectedCategory]
  );

  const tagMap = useMemo(() => {
    const map = new Map<string, Tag>();
    for (const t of tags) {
      map.set(t.id, t);
    }
    return map;
  }, [tags]);

  const getCategoryPathLabel = (categoryId: string): string => {
    if (!categoryId) return t('canvas.uncategorized');
    const cat = categoryMap.get(categoryId);
    if (!cat) return t('canvas.uncategorized');
    if (cat.parentId) {
      const parent = categoryMap.get(cat.parentId);
      if (parent) return `${parent.name} / ${cat.name}`;
    }
    return cat.name;
  };

  const tabooCount = useMemo(() => items.filter((i) => i.isTaboo).length, [items]);
  const ownedCount = useMemo(() => items.filter((i) => i.isOwned).length, [items]);

  const filteredItems = useMemo(() => {
    let subset = items;

    // 1. Category / subcategory filter
    if (selectedCategoryId) {
      const childIds = new Set(
        categories
          .filter((c) => c.parentId === selectedCategoryId)
          .map((c) => c.id)
      );
      subset = subset.filter(
        (item) =>
          item.categoryId === selectedCategoryId || childIds.has(item.categoryId)
      );
    }

    // 2. Owned status filter
    if (ownedFilter === 'active') {
      subset = subset.filter((item) => !item.isOwned);
    } else if (ownedFilter === 'owned') {
      subset = subset.filter((item) => item.isOwned);
    }

    // 3. Taboo quick filter
    if (tabooOnly) {
      subset = subset.filter((item) => item.isTaboo);
    }

    // 4. Colored tag multi-filter
    if (selectedTagIds.length > 0) {
      subset = subset.filter((item) =>
        selectedTagIds.every((tagId) => item.tagIds.includes(tagId))
      );
    }

    // 5. Live search (title, note, tag names, links, image descriptions, price)
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      subset = subset.filter((item) => {
        if (item.title.toLowerCase().includes(q)) return true;
        if (item.note.toLowerCase().includes(q)) return true;
        if (item.price && item.price.toLowerCase().includes(q)) return true;
        if (
          item.tagIds.some((id) => {
            const t = tagMap.get(id);
            return t ? t.name.toLowerCase().includes(q) : false;
          })
        ) {
          return true;
        }
        if (
          item.links.some(
            (lnk) =>
              lnk.url.toLowerCase().includes(q) ||
              (lnk.label && lnk.label.toLowerCase().includes(q))
          )
        ) {
          return true;
        }
        if (
          item.images.some(
            (img) => img.description && img.description.toLowerCase().includes(q)
          )
        ) {
          return true;
        }
        return false;
      });
    }

    return subset;
  }, [
    items,
    categories,
    selectedCategoryId,
    ownedFilter,
    tabooOnly,
    selectedTagIds,
    searchQuery,
    tagMap,
  ]);

  const hasActiveSearch = searchQuery.trim().length > 0;
  const hasSecondaryFilters =
    selectedTagIds.length > 0 || ownedFilter !== 'all' || tabooOnly;
  const hasAnyFilter = hasActiveSearch || hasSecondaryFilters;

  const renderReactionsCompact = (item: Item) => {
    if (item.isTaboo) {
      return (
        <span className="inline-flex items-center gap-1 rounded-[4px] border border-rose-500/35 bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-medium text-rose-600 dark:text-rose-300">
          <span>💔</span>
          <span>{t('canvas.tabooBadge')}</span>
        </span>
      );
    }

    const parts = [];
    if (item.loveLevel > 0) {
      parts.push(
        <span
          key="love"
          title={t('canvas.loveTitle', { level: item.loveLevel })}
          className="inline-flex items-center gap-0.5 rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ks-text-2"
        >
          <span className="text-[11px]">❤️</span>
          <span>{item.loveLevel}</span>
        </span>
      );
    }
    if (item.fireLevel > 0) {
      parts.push(
        <span
          key="fire"
          title={t('canvas.fireTitle', { level: item.fireLevel })}
          className="inline-flex items-center gap-0.5 rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-ks-text-2"
        >
          <span className="text-[11px]">🔥</span>
          <span>{item.fireLevel}</span>
        </span>
      );
    }
    if (item.isMaybe) {
      parts.push(
        <span
          key="maybe"
          title={t('canvas.maybeLabel')}
          className="inline-flex items-center gap-1 rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 text-[11px] text-ks-text-2"
        >
          <span>🤍</span>
          <span>{t('canvas.maybeLabel')}</span>
        </span>
      );
    }

    return parts.length > 0 ? <div className="flex flex-wrap items-center gap-1">{parts}</div> : null;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top Category & Toolbar Region */}
      <div className="shrink-0 space-y-2.5 border-b border-ks-border bg-ks-bg px-5 py-3.5">
        <CategoryBar
          categories={categories}
          items={items}
          selectedCategoryId={selectedCategoryId}
          expandedParentId={expandedParentId}
          onSelectCategory={onSelectCategory}
          onAddCategory={onAddCategory}
          onEditCategory={onEditCategory}
          onTogglePinCategory={onTogglePinCategory}
          onRequestClearCategory={onRequestClearCategory}
          onRequestDeleteCategory={onRequestDeleteCategory}
        />

        {/* Row 2: Live Search + Mode Switcher + Primary Add CTA */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ks-subtle" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t('canvas.searchPlaceholder')}
              aria-label={t('canvas.searchAria')}
              className="h-9 w-full rounded-[6px] border border-ks-border bg-ks-surface pl-9 pr-16 text-[13px] text-ks-text placeholder:text-ks-subtle transition-colors duration-[170ms] hover:border-ks-border-strong focus:border-ks-accent focus:outline-none"
            />
            {hasActiveSearch ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label={t('canvas.clearSearchAria')}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-ks-subtle">
                Ctrl+K
              </kbd>
            )}
          </div>

          {/* Tops-template category quick toggle */}
          {isTopsTemplateCategory && (
            <div
              role="group"
              aria-label={t('canvas.topsCategoryModeAria')}
              className="flex h-9 items-center rounded-[6px] border border-ks-border bg-ks-surface p-0.5"
            >
              <button
                type="button"
                onClick={() => setTopsCategoryAsGrid(false)}
                aria-pressed={!topsCategoryAsGrid}
                className={`flex h-full items-center gap-1.5 rounded-[4px] px-2.5 text-[12px] font-medium transition-colors duration-[170ms] ${
                  !topsCategoryAsGrid
                    ? 'bg-ks-accent-soft text-ks-accent-fg'
                    : 'text-ks-muted hover:text-ks-text'
                }`}
              >
                <Trophy className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{t('canvas.topsToggle')}</span>
              </button>
              <button
                type="button"
                onClick={() => setTopsCategoryAsGrid(true)}
                aria-pressed={topsCategoryAsGrid}
                className={`flex h-full items-center gap-1.5 rounded-[4px] px-2.5 text-[12px] font-medium transition-colors duration-[170ms] ${
                  topsCategoryAsGrid
                    ? 'bg-ks-accent-soft text-ks-accent-fg'
                    : 'text-ks-muted hover:text-ks-text'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{t('canvas.gridToggle')}</span>
              </button>
            </div>
          )}

          {/* 3-Mode View Switcher (shown in standard grid mode) */}
          {!showScopedTopsBoard && (
            <div
              role="group"
              aria-label={t('canvas.viewModeAria')}
              className="flex h-9 items-center rounded-[6px] border border-ks-border bg-ks-surface p-0.5"
            >
              {VIEW_MODES.map((mode) => {
                const Icon = mode.icon;
                const isActive = viewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => onViewModeChange(mode.id)}
                    aria-pressed={isActive}
                    className={`flex h-full items-center gap-1.5 rounded-[4px] px-2.5 text-[12px] font-medium transition-colors duration-[170ms] ${
                      isActive
                        ? 'bg-ks-accent-soft text-ks-accent-fg'
                        : 'text-ks-muted hover:text-ks-text'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="whitespace-nowrap">{t(mode.labelKey)}</span>
                    {isActive && (
                      <span className="ml-0.5 font-mono text-[11px] tabular-nums text-ks-accent-fg">
                        {filteredItems.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {!showScopedTopsBoard && (
            <button
              type="button"
              onClick={onAddItem}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-[6px] bg-ks-accent px-3.5 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              <span className="whitespace-nowrap">{t('canvas.addItem')}</span>
            </button>
          )}
        </div>

        {/* Row 3: Quick Status & Colored Tag Filter Strip */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {/* Ownership filter segmented control */}
          <div
            role="group"
            aria-label={t('canvas.ownershipFilterAria')}
            className="flex h-7 items-center rounded-[5px] border border-ks-border bg-ks-surface p-0.5 text-[11px]"
          >
            <button
              type="button"
              onClick={() => onOwnedFilterChange('all')}
              className={`h-full rounded-[3px] px-2 font-medium transition-colors duration-[150ms] ${
                ownedFilter === 'all'
                  ? 'bg-ks-surface-3 text-ks-text'
                  : 'text-ks-muted hover:text-ks-text'
              }`}
            >
              {t('canvas.filterAll')}
            </button>
            <button
              type="button"
              onClick={() => onOwnedFilterChange('active')}
              className={`h-full rounded-[3px] px-2 font-medium transition-colors duration-[150ms] ${
                ownedFilter === 'active'
                  ? 'bg-ks-accent-soft text-ks-accent-fg'
                  : 'text-ks-muted hover:text-ks-text'
              }`}
            >
              {t('canvas.filterActive')}
            </button>
            <button
              type="button"
              onClick={() => onOwnedFilterChange('owned')}
              className={`flex h-full items-center gap-1 rounded-[3px] px-2 font-medium transition-colors duration-[150ms] ${
                ownedFilter === 'owned'
                  ? 'bg-ks-accent-soft text-ks-accent-fg'
                  : 'text-ks-muted hover:text-ks-text'
              }`}
            >
              <span>{t('canvas.filterOwned')}</span>
              <span className="font-mono text-[10px] tabular-nums opacity-75">{ownedCount}</span>
            </button>
          </div>

          {/* 💔 Taboo quick filter */}
          <button
            type="button"
            onClick={onToggleTabooOnly}
            aria-pressed={tabooOnly}
            className={`flex h-7 items-center gap-1 rounded-[5px] border px-2 text-[11px] font-medium transition-colors duration-[170ms] ${
              tabooOnly
                ? 'border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                : 'border-ks-border bg-ks-surface text-ks-muted hover:border-rose-500/40 hover:text-rose-600 dark:hover:text-rose-300'
            }`}
          >
            <span>💔</span>
            <span>{t('canvas.filterTaboo')}</span>
            <span className="font-mono text-[10px] tabular-nums opacity-75">{tabooCount}</span>
          </button>

          {/* Divider before tags */}
          {tags.length > 0 && (
            <span className="mx-1 h-4 w-px bg-ks-border" aria-hidden="true" />
          )}

          {/* Colored Tags Filter Strip */}
          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <TagIcon className="h-3 w-3 text-ks-faint" aria-hidden="true" />
              {tags.map((tag) => {
                const isSelected = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => onToggleTagFilter(tag.id)}
                    aria-pressed={isSelected}
                    style={{
                      borderColor: isSelected ? `${tag.color}AA` : 'var(--ks-border)',
                      backgroundColor: isSelected ? `${tag.color}22` : 'var(--ks-surface)',
                      color: isSelected ? 'var(--ks-text)' : 'var(--ks-muted)',
                    }}
                    className="flex h-7 items-center gap-1.5 rounded-[5px] border px-2 text-[11px] font-medium transition-colors duration-[170ms] hover:text-ks-text"
                  >
                    <span
                      aria-hidden="true"
                      style={{ backgroundColor: tag.color }}
                      className="h-2 w-2 shrink-0 rounded-[2px]"
                    />
                    <span className="max-w-[120px] truncate whitespace-nowrap">{tag.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Reset Filters */}
          {hasSecondaryFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-auto flex h-7 items-center gap-1 rounded-[5px] border border-ks-border bg-ks-surface-2 px-2 text-[11px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:text-ks-text"
            >
              <X className="h-3 w-3" />
              <span>{t('canvas.resetFilters')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Area: Scoped Tops Board OR Standard Grid/List Canvas */}
      {showScopedTopsBoard && selectedCategory ? (
        <TopsView
          scopeCategoryId={selectedCategory.id}
          scopeTitle={selectedCategory.name}
          rows={scopedTopRows}
          items={filteredItems}
          onAddRow={() => onAddTopRow(selectedCategory.id)}
          onEditRow={onEditTopRow}
          onQuickSaveRow={onQuickSaveTopRow}
          onCreateDefaultRows={() => onCreateDefaultTopRows(selectedCategory.id)}
          onReorderRow={(rowId, dir) =>
            onReorderTopRow(rowId, dir, selectedCategory.id)
          }
          onRequestDeleteRow={onRequestDeleteTopRow}
          onMoveItem={(itemId, targetRowId, targetIdx) =>
            onMoveItemInTops(itemId, targetRowId, targetIdx, selectedCategory.id)
          }
          onAddItem={onAddItem}
          onOpenItem={onOpenItem}
          onOpenLightbox={onOpenLightbox}
        />
      ) : (
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {filteredItems.length === 0 ? (
          <div className="flex min-h-[340px] flex-col items-center justify-center rounded-[8px] border border-dashed border-ks-border bg-ks-surface/40 px-6 py-12 text-center">
            <div className="flex h-11 w-11 items-center justify-center rounded-[8px] border border-ks-border bg-ks-surface-2 text-ks-muted">
              {hasAnyFilter ? (
                <Search className="h-5 w-5" />
              ) : (
                <LayoutGrid className="h-5 w-5" />
              )}
            </div>
            <h3 className="mt-4 text-[15px] font-semibold text-ks-text">
              {hasAnyFilter ? t('canvas.emptyFilteredTitle') : t('canvas.emptyDefaultTitle')}
            </h3>
            <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-ks-muted">
              {hasAnyFilter
                ? t('canvas.emptyFilteredDescription')
                : t('canvas.emptyDefaultDescription')}
            </p>
            <div className="mt-5 flex items-center gap-2">
              {hasAnyFilter ? (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onResetFilters();
                  }}
                  className="h-8 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3.5 text-[13px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
                >
                  {t('canvas.resetFilters')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onAddItem}
                  className="flex h-8 items-center gap-1.5 rounded-[6px] bg-ks-accent px-3.5 text-[13px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                  <span>{t('canvas.addItem')}</span>
                </button>
              )}
            </div>
          </div>
        ) : viewMode === 'card' ? (
          /* Mode 3 (Default): Картка */
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filteredItems.map((item) => {
              const catLabel = getCategoryPathLabel(item.categoryId);
              const primaryImage = item.images[0];
              const itemTags = item.tagIds
                .map((id) => tagMap.get(id))
                .filter((t): t is Tag => Boolean(t));
              const reactionsNode = renderReactionsCompact(item);

              return (
                <article
                  key={item.id}
                  onClick={() => onOpenItem(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.code === 'Enter' || e.code === 'Space') {
                      e.preventDefault();
                      onOpenItem(item);
                    }
                  }}
                  className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-[8px] border transition-colors duration-[170ms] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ks-accent ${
                    item.isTaboo
                      ? 'border-rose-500/40 bg-rose-500/[0.06] dark:bg-[#151113] hover:border-rose-400/65'
                      : 'border-ks-border bg-ks-surface hover:border-ks-border-strong'
                  }`}
                >
                  {/* Card Thumbnail (clicking opens Lightbox directly if image exists) */}
                  <div
                    className={`relative aspect-[4/3] w-full overflow-hidden border-b bg-ks-chrome ${
                      item.isTaboo ? 'border-rose-500/25' : 'border-ks-border'
                    }`}
                  >
                    {primaryImage ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenLightbox(item.images, 0, item);
                        }}
                        title={t('canvas.openImageLightboxTitle')}
                        className="block h-full w-full focus-visible:outline-none"
                      >
                        <img
                          src={primaryImage.dataUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-[170ms] group-hover:scale-[1.02]"
                        />
                      </button>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-ks-surface text-ks-faint">
                        <ImageIcon className="h-6 w-6" />
                        <span className="text-[11px]">{t('canvas.noImage')}</span>
                      </div>
                    )}

                    {/* Top-left subtle Owned badge */}
                    {item.isOwned && (
                      <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded-[4px] border border-ks-accent-border bg-ks-badge-bg px-1.5 py-0.5 text-[11px] font-medium text-ks-accent-fg">
                        <Check className="h-3 w-3 stroke-[2.5]" />
                        <span>{t('canvas.ownedBadge')}</span>
                      </span>
                    )}

                    {/* Bottom-right multi-image counter */}
                    {item.images.length > 1 && (
                      <span className="pointer-events-none absolute bottom-2 right-2 flex items-center gap-1 rounded-[4px] border border-ks-border bg-ks-badge-bg px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-ks-text">
                        <Images className="h-3 w-3 text-ks-accent-fg" />
                        <span>{item.images.length}</span>
                      </span>
                    )}

                    {/* Top-right hover action buttons */}
                    <div
                      className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity duration-[170ms] group-hover:opacity-100 focus-within:opacity-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleItemOwned(item.id)}
                        title={
                          item.isOwned
                            ? t('canvas.unmarkOwnedTitle')
                            : t('canvas.markOwnedTitle')
                        }
                        aria-label={
                          item.isOwned
                            ? t('canvas.unmarkOwnedAria')
                            : t('canvas.markOwnedAria')
                        }
                        className={`flex h-7 w-7 items-center justify-center rounded-[5px] border bg-ks-badge-bg transition-colors duration-[170ms] ${
                          item.isOwned
                            ? 'border-ks-accent text-ks-accent-fg'
                            : 'border-ks-border-strong text-ks-text hover:border-ks-accent hover:text-ks-accent-fg'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenItem(item)}
                        title={t('canvas.editItemTitle')}
                        aria-label={t('canvas.editItemAria', { title: item.title })}
                        className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-ks-border-strong bg-ks-badge-bg text-ks-text transition-colors duration-[170ms] hover:border-ks-accent hover:text-ks-accent-fg"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteItem(item)}
                        title={t('canvas.deleteItemTitle')}
                        aria-label={t('canvas.deleteItemAria', { title: item.title })}
                        className="flex h-7 w-7 items-center justify-center rounded-[5px] border border-ks-border-strong bg-ks-badge-bg text-ks-text transition-colors duration-[170ms] hover:border-red-500/60 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
                    <div className="space-y-2">
                      {/* Title + Compact Price */}
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 text-[14px] font-semibold leading-snug text-ks-text">
                          {item.title}
                        </h3>
                        {item.price && (
                          <span className="shrink-0 rounded-[4px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-ks-text">
                            {item.price}
                          </span>
                        )}
                      </div>

                      {/* Reactions */}
                      {reactionsNode}

                      {/* Colored Tag Chips */}
                      {itemTags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {itemTags.slice(0, 3).map((tag) => (
                            <span
                              key={tag.id}
                              style={{
                                borderColor: `${tag.color}55`,
                                backgroundColor: `${tag.color}18`,
                                color: 'var(--ks-text-2)',
                              }}
                              className="inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] font-medium"
                            >
                              <span
                                aria-hidden="true"
                                style={{ backgroundColor: tag.color }}
                                className="h-1.5 w-1.5 shrink-0 rounded-[1px]"
                              />
                              <span className="max-w-[92px] truncate">{tag.name}</span>
                            </span>
                          ))}
                          {itemTags.length > 3 && (
                            <span className="px-1 py-0.5 font-mono text-[10px] text-ks-subtle">
                              +{itemTags.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      {item.note && (
                        <p className="line-clamp-2 text-[12px] leading-relaxed text-ks-muted">
                          {item.note}
                        </p>
                      )}
                    </div>

                    {/* Footer metadata line */}
                    <div className="flex items-center justify-between gap-2 border-t border-ks-border/70 pt-2 text-[11px] text-ks-subtle">
                      <span className="truncate">{catLabel}</span>
                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] tabular-nums">
                        {item.links.length > 0 && (
                          <span
                            title={t('canvas.linksCountTitle', { count: item.links.length })}
                            className="inline-flex items-center gap-0.5 text-ks-muted"
                          >
                            <Link2 className="h-3 w-3" />
                            <span>{item.links.length}</span>
                          </span>
                        )}
                        {item.mentionedDate && (
                          <span>{formatIsoDateShort(item.mentionedDate, language)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : viewMode === 'image-only' ? (
          /* Mode 2: Тільки картинка — clean image-only grid opening Lightbox */
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredItems.map((item) => {
              const primaryImage = item.images[0];
              return (
                <div
                  key={item.id}
                  className={`group relative aspect-square w-full overflow-hidden rounded-[6px] border bg-ks-surface transition-colors duration-[170ms] ${
                    item.isTaboo
                      ? 'border-rose-500/45 hover:border-rose-400/75'
                      : 'border-ks-border hover:border-ks-accent/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (primaryImage) {
                        onOpenLightbox(item.images, 0, item);
                      } else {
                        onOpenItem(item);
                      }
                    }}
                    title={item.title}
                    className="block h-full w-full text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ks-accent"
                  >
                    {primaryImage ? (
                      <img
                        src={primaryImage.dataUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-[170ms] group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-ks-subtle">
                        <ImageIcon className="h-6 w-6 text-ks-faint" />
                        <span className="line-clamp-2 text-[12px] font-medium text-ks-muted">
                          {item.title}
                        </span>
                      </div>
                    )}
                  </button>

                  {item.isOwned && (
                    <span className="pointer-events-none absolute left-2 top-2 flex h-5 items-center gap-0.5 rounded-[4px] border border-ks-accent-border bg-ks-badge-bg px-1.5 text-[10px] font-medium text-ks-accent-fg">
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </span>
                  )}

                  {item.images.length > 1 && (
                    <span className="pointer-events-none absolute right-2 bottom-2 flex items-center gap-1 rounded-[4px] border border-ks-border bg-ks-badge-bg px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-ks-text">
                      <Images className="h-3 w-3 text-ks-accent-fg" />
                      <span>{item.images.length}</span>
                    </span>
                  )}

                  {/* Quick Edit trigger on hover */}
                  <button
                    type="button"
                    onClick={() => onOpenItem(item)}
                    title={t('canvas.editItemTitle')}
                    aria-label={t('canvas.editItemAria', { title: item.title })}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-[5px] border border-ks-border-strong bg-ks-badge-bg text-ks-text opacity-0 transition-opacity duration-[170ms] hover:border-ks-accent hover:text-ks-accent-fg group-hover:opacity-100 focus-visible:opacity-100"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>

                  {primaryImage && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2.5 pr-12 opacity-0 transition-opacity duration-[170ms] group-hover:opacity-100">
                      <span className="line-clamp-1 text-[12px] font-medium text-white">
                        {item.title}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Mode 1: Тільки назва — compact list rows */
          <div className="overflow-hidden rounded-[8px] border border-ks-border bg-ks-surface">
            <div className="flex items-center justify-between border-b border-ks-border bg-ks-chrome px-4 py-2 text-[11px] font-medium text-ks-subtle">
              <span>
                {t('canvas.listHeaderTitle', {
                  count: filteredItems.length,
                  unit: pluralizeByLang(
                    filteredItems.length,
                    language,
                    t('common.itemSingular'),
                    t('common.itemFew'),
                    t('common.itemMany')
                  ),
                })}
              </span>
              <span className="hidden sm:inline">{t('canvas.listHeaderDetails')}</span>
            </div>
            <ul className="divide-y divide-ks-border">
              {filteredItems.map((item) => {
                const catLabel = getCategoryPathLabel(item.categoryId);
                const itemTags = item.tagIds
                  .map((id) => tagMap.get(id))
                  .filter((t): t is Tag => Boolean(t));

                return (
                  <li
                    key={item.id}
                    className={`group flex min-h-[42px] items-center justify-between gap-4 px-4 py-2 transition-colors duration-[170ms] ${
                      item.isTaboo
                        ? 'bg-rose-500/[0.04] hover:bg-rose-500/[0.08]'
                        : 'hover:bg-ks-surface-2'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onOpenItem(item)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left focus-visible:outline-none"
                    >
                      {item.isOwned && (
                        <span
                          title={t('canvas.ownedShortTooltip')}
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border border-ks-accent-border bg-ks-accent-soft text-ks-accent-fg"
                        >
                          <Check className="h-3 w-3 stroke-[2.5]" />
                        </span>
                      )}
                      <span
                        className={`truncate text-[13px] font-medium ${
                          item.isTaboo
                            ? 'text-rose-700 dark:text-rose-200 group-hover:text-rose-800 dark:group-hover:text-rose-100'
                            : 'text-ks-text group-hover:text-ks-accent-fg'
                        }`}
                      >
                        {item.title}
                      </span>

                      {/* Compact inline reactions */}
                      {item.isTaboo ? (
                        <span className="shrink-0 text-[11px] text-rose-600 dark:text-rose-300">
                          💔 {t('canvas.tabooBadge')}
                        </span>
                      ) : (
                        <span className="hidden shrink-0 items-center gap-1.5 font-mono text-[11px] tabular-nums text-ks-muted md:inline-flex">
                          {item.loveLevel > 0 && <span>❤️{item.loveLevel}</span>}
                          {item.fireLevel > 0 && <span>🔥{item.fireLevel}</span>}
                          {item.isMaybe && <span>🤍</span>}
                        </span>
                      )}

                      {/* Compact colored tag dots */}
                      {itemTags.length > 0 && (
                        <span className="hidden shrink-0 items-center gap-1 lg:inline-flex">
                          {itemTags.slice(0, 3).map((tag) => (
                            <span
                              key={tag.id}
                              style={{
                                borderColor: `${tag.color}55`,
                                backgroundColor: `${tag.color}18`,
                              }}
                              className="inline-flex items-center gap-1 rounded-[4px] border px-1.5 py-0.5 text-[10px] text-ks-text-2"
                            >
                              <span
                                style={{ backgroundColor: tag.color }}
                                className="h-1.5 w-1.5 rounded-[1px]"
                              />
                              <span>{tag.name}</span>
                            </span>
                          ))}
                        </span>
                      )}
                    </button>

                    <div className="flex shrink-0 items-center gap-3">
                      {item.price && (
                        <span className="font-mono text-[11px] tabular-nums text-ks-text">
                          {item.price}
                        </span>
                      )}
                      <span className="hidden text-[12px] text-ks-muted sm:inline">
                        {catLabel}
                      </span>
                      <div className="flex items-center gap-1 opacity-0 transition-opacity duration-[170ms] group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={() => onToggleItemOwned(item.id)}
                          title={
                            item.isOwned
                              ? t('canvas.unmarkOwnedShortTitle')
                              : t('canvas.ownedToggleShortTitle')
                          }
                          className={`flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors duration-[170ms] hover:bg-ks-surface-3 ${
                            item.isOwned ? 'text-ks-accent-fg' : 'text-ks-muted hover:text-ks-accent-fg'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenItem(item)}
                          title={t('canvas.editItemTitle')}
                          aria-label={t('canvas.editItemAria', { title: item.title })}
                          className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteItem(item)}
                          title={t('canvas.deleteItemTitle')}
                          aria-label={t('canvas.deleteItemAria', { title: item.title })}
                          className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
