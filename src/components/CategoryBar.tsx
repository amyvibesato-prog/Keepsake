import {
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  Eraser,
  Folder,
  Layers,
  Pencil,
  Pin,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { Category, Item } from '../types/models';

interface CategoryBarProps {
  categories: Category[];
  items: Item[];
  selectedCategoryId: string | null;
  expandedParentId: string | null;
  onSelectCategory: (categoryId: string | null) => void;
  onAddCategory: (parentId?: string | null) => void;
  onEditCategory: (category: Category) => void;
  onTogglePinCategory: (categoryId: string) => void;
  onRequestClearCategory: (category: Category) => void;
  onRequestDeleteCategory: (category: Category) => void;
}

export function CategoryBar({
  categories,
  items,
  selectedCategoryId,
  expandedParentId,
  onSelectCategory,
  onAddCategory,
  onEditCategory,
  onTogglePinCategory,
  onRequestClearCategory,
  onRequestDeleteCategory,
}: CategoryBarProps) {
  const { t } = useI18n();
  const topLevelCategories = categories.filter((c) => c.parentId === null);

  const getSubcategories = (parentId: string) =>
    categories.filter((c) => c.parentId === parentId);

  const countItemsForCategory = (cat: Category): number => {
    const childIds = new Set(
      categories.filter((c) => c.parentId === cat.id).map((c) => c.id)
    );
    return items.filter((item) => item.categoryId === cat.id || childIds.has(item.categoryId))
      .length;
  };

  const selectedCategory = selectedCategoryId
    ? categories.find((c) => c.id === selectedCategoryId) ?? null
    : null;

  const activeParent = expandedParentId
    ? topLevelCategories.find((c) => c.id === expandedParentId) ?? null
    : null;

  const activeSubcategories = activeParent ? getSubcategories(activeParent.id) : [];

  return (
    <div className="space-y-2">
      {/* Row 1: Top-level categories bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* "All" tab */}
        <button
          type="button"
          onClick={() => onSelectCategory(null)}
          className={`flex h-9 items-center gap-2 rounded-[6px] border px-3 text-[13px] font-medium transition-colors duration-[170ms] ${
            selectedCategoryId === null
              ? 'border-ks-accent bg-ks-accent font-semibold text-ks-accent-text'
              : 'border-ks-border bg-ks-surface text-ks-text-2 hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text'
          }`}
        >
          <Layers className="h-3.5 w-3.5 shrink-0" />
          <span className="whitespace-nowrap">{t('categoryBar.allTab')}</span>
          <span
            className={`font-mono text-[11px] tabular-nums ${
              selectedCategoryId === null ? 'text-ks-accent-text/75' : 'text-ks-subtle'
            }`}
          >
            {items.length}
          </span>
        </button>

        {/* Top-level user categories */}
        {topLevelCategories.map((cat) => {
          const children = getSubcategories(cat.id);
          const hasChildren = children.length > 0;
          const isDirectActive = selectedCategoryId === cat.id;
          const isParentOfActive =
            selectedCategory !== null && selectedCategory.parentId === cat.id;
          const isHighlighted = isDirectActive || isParentOfActive;
          const isExpanded = expandedParentId === cat.id;
          const count = countItemsForCategory(cat);

          return (
            <div key={cat.id} className="group relative flex items-center">
              <button
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`flex h-9 items-center gap-2 rounded-[6px] border px-3 text-[13px] transition-colors duration-[170ms] ${
                  isHighlighted
                    ? 'border-ks-accent bg-ks-accent font-semibold text-ks-accent-text'
                    : 'border-ks-border bg-ks-surface font-medium text-ks-text-2 hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text'
                }`}
              >
                {cat.template === 'tops' ? (
                  <Trophy className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <Folder className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="max-w-[160px] truncate whitespace-nowrap">{cat.name}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    isHighlighted ? 'text-ks-accent-text/75' : 'text-ks-subtle'
                  }`}
                >
                  {count}
                </span>
                {hasChildren &&
                  (isExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  ))}
              </button>
            </div>
          );
        })}

        {/* Add Category button */}
        <button
          type="button"
          onClick={() => onAddCategory(null)}
          className="flex h-9 items-center gap-1.5 rounded-[6px] border border-dashed border-ks-border bg-transparent px-3 text-[13px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface hover:text-ks-text"
        >
          <Plus className="h-3.5 w-3.5 text-ks-accent-fg" />
          <span className="whitespace-nowrap">{t('categoryBar.addCategory')}</span>
        </button>

        {/* Active category quick management actions (Edit / Pin / Delete) */}
        {selectedCategory && (
          <div className="ml-auto flex items-center gap-1 rounded-[6px] border border-ks-border bg-ks-surface p-1">
            {selectedCategory.parentId === null && (
              <button
                type="button"
                onClick={() => onAddCategory(selectedCategory.id)}
                title={t('categoryBar.addSubcategoryTitle', { name: selectedCategory.name })}
                className="flex h-7 items-center gap-1 rounded-[4px] px-2 text-[11px] font-medium text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
              >
                <Plus className="h-3 w-3 text-ks-accent-fg" />
                <span className="hidden whitespace-nowrap sm:inline">
                  {t('categoryBar.addSubcategory')}
                </span>
              </button>
            )}
            {selectedCategory.parentId === null && (
              <button
                type="button"
                onClick={() => onTogglePinCategory(selectedCategory.id)}
                title={
                  selectedCategory.pinned
                    ? t('categoryBar.unpinCategoryTitle')
                    : t('categoryBar.pinCategoryTitle')
                }
                aria-label={
                  selectedCategory.pinned
                    ? t('categoryBar.unpinCategoryAria')
                    : t('categoryBar.pinCategoryAria')
                }
                className={`flex h-7 w-7 items-center justify-center rounded-[4px] transition-colors duration-[170ms] ${
                  selectedCategory.pinned
                    ? 'bg-ks-accent-soft text-ks-accent-fg'
                    : 'text-ks-muted hover:bg-ks-surface-3 hover:text-ks-text'
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditCategory(selectedCategory)}
              title={t('categoryBar.editCategoryTitle', { name: selectedCategory.name })}
              aria-label={t('categoryBar.editCategoryAria', { name: selectedCategory.name })}
              className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-ks-surface-3 hover:text-ks-text"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRequestClearCategory(selectedCategory)}
              title={t('categoryBar.clearCategoryTitle', { name: selectedCategory.name })}
              aria-label={t('categoryBar.clearCategoryAria', {
                name: selectedCategory.name,
              })}
              className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-amber-500/15 hover:text-amber-500 dark:hover:text-amber-400"
            >
              <Eraser className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteCategory(selectedCategory)}
              title={t('categoryBar.deleteCategoryTitle', { name: selectedCategory.name })}
              aria-label={t('categoryBar.deleteCategoryAria', {
                name: selectedCategory.name,
              })}
              className="flex h-7 w-7 items-center justify-center rounded-[4px] text-ks-muted transition-colors duration-[170ms] hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Row 2: Expandable Subcategories Bar */}
      {activeParent && activeSubcategories.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-[6px] border border-ks-border bg-ks-chrome px-2.5 py-2">
          <div className="mr-1 flex items-center gap-1.5 text-[12px] text-ks-subtle">
            <CornerDownRight className="h-3.5 w-3.5 text-ks-accent-fg" />
            <span className="whitespace-nowrap">{activeParent.name}:</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectCategory(activeParent.id)}
            className={`flex h-7 items-center gap-1.5 rounded-[4px] border px-2.5 text-[12px] font-medium transition-colors duration-[170ms] ${
              selectedCategoryId === activeParent.id
                ? 'border-ks-accent-border bg-ks-accent-soft text-ks-accent-fg'
                : 'border-transparent bg-ks-surface text-ks-muted hover:border-ks-border hover:text-ks-text'
            }`}
          >
            <span className="whitespace-nowrap">{t('categoryBar.allSubcategories')}</span>
            <span className="font-mono text-[11px] tabular-nums opacity-75">
              {countItemsForCategory(activeParent)}
            </span>
          </button>

          {activeSubcategories.map((sub) => {
            const isSubActive = selectedCategoryId === sub.id;
            const subCount = items.filter((i) => i.categoryId === sub.id).length;

            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectCategory(sub.id)}
                className={`flex h-7 items-center gap-1.5 rounded-[4px] border px-2.5 text-[12px] font-medium transition-colors duration-[170ms] ${
                  isSubActive
                    ? 'border-ks-accent-border bg-ks-accent-soft text-ks-accent-fg'
                    : 'border-ks-border bg-ks-surface text-ks-text-2 hover:border-ks-border-strong hover:bg-ks-surface-2 hover:text-ks-text'
                }`}
              >
                <span className="max-w-[150px] truncate whitespace-nowrap">{sub.name}</span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">{subCount}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onAddCategory(activeParent.id)}
            className="flex h-7 items-center gap-1 rounded-[4px] border border-dashed border-ks-border px-2 text-[11px] font-medium text-ks-muted transition-colors duration-[170ms] hover:border-ks-border-strong hover:text-ks-text"
          >
            <Plus className="h-3 w-3 text-ks-accent-fg" />
            <span className="whitespace-nowrap">{t('categoryBar.addSubcategory')}</span>
          </button>
        </div>
      )}
    </div>
  );
}
