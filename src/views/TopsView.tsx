import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  GripVertical,
  Image as ImageIcon,
  Images,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { TopRowInput } from '../hooks/useKeepsakeStore';
import { useI18n } from '../i18n/useI18n';
import type { Item, ItemImage, TopTierRow } from '../types/models';
import { pluralizeByLang } from '../utils/date';

interface TopsViewProps {
  scopeCategoryId: string | null;
  scopeTitle?: string;
  rows: TopTierRow[];
  items: Item[];
  onAddRow: () => void;
  onEditRow: (row: TopTierRow) => void;
  onQuickSaveRow: (input: TopRowInput) => Promise<void> | void;
  onCreateDefaultRows: () => Promise<void> | void;
  onReorderRow: (rowId: string, direction: 'up' | 'down') => void;
  onRequestDeleteRow: (row: TopTierRow) => void;
  onMoveItem: (itemId: string, targetRowId: string | null, targetIndex: number) => void;
  onAddItem: () => void;
  onOpenItem: (item: Item) => void;
  onOpenLightbox: (images: ItemImage[], index: number, item: Item) => void;
}

interface ActiveDragInfo {
  itemId: string;
  sourceRowId: string | null;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  initialX: number;
  initialY: number;
}

interface DropTarget {
  /** null means dropping back into the Unranked Pool */
  rowId: string | null;
  index: number;
}

const DRAG_THRESHOLD_PX = 5;

export function TopsView({
  scopeCategoryId,
  scopeTitle,
  rows,
  items,
  onAddRow,
  onEditRow,
  onQuickSaveRow,
  onCreateDefaultRows,
  onReorderRow,
  onRequestDeleteRow,
  onMoveItem,
  onAddItem,
  onOpenItem,
  onOpenLightbox,
}: TopsViewProps) {
  const { language, t } = useI18n();
  const [poolOpen, setPoolOpen] = useState(true);
  const [inlineEditRowId, setInlineEditRowId] = useState<string | null>(null);
  const [inlineEditTitle, setInlineEditTitle] = useState('');

  // Pointer-event drag state
  const [activeDrag, setActiveDrag] = useState<ActiveDragInfo | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const rowDropRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const poolDropRef = useRef<HTMLDivElement | null>(null);

  const pendingDragRef = useRef<{
    itemId: string;
    sourceRowId: string | null;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    pointerId: number;
  } | null>(null);

  const activeDragRef = useRef<ActiveDragInfo | null>(null);
  const dropTargetRef = useRef<DropTarget | null>(null);
  const suppressClickRef = useRef(false);
  const latestMoveRef = useRef(onMoveItem);
  latestMoveRef.current = onMoveItem;

  const itemMap = useMemo(() => {
    const map = new Map<string, Item>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const sortedRows = useMemo(
    () => [...rows].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt),
    [rows]
  );

  // Deduplicate placed items across rows and compute unranked pool
  const { placedIds, unrankedItems } = useMemo(() => {
    const placed = new Set<string>();
    for (const row of sortedRows) {
      for (const id of row.itemIds) {
        if (itemMap.has(id)) {
          placed.add(id);
        }
      }
    }
    const unranked = items.filter((item) => !placed.has(item.id));
    return { placedIds: placed, unrankedItems: unranked };
  }, [sortedRows, items, itemMap]);

  const draggedItem = activeDrag ? itemMap.get(activeDrag.itemId) ?? null : null;

  // Hit-test pointer against every tier row and exact card slot (supports horizontal flex-wrap!)
  const computeDropTarget = (clientX: number, clientY: number, draggedId: string): DropTarget | null => {
    // 1. Check each tier row drop container
    for (const row of sortedRows) {
      const container = rowDropRefs.current.get(row.id);
      if (!container) continue;
      const rect = container.getBoundingClientRect();
      if (
        clientX >= rect.left - 8 &&
        clientX <= rect.right + 8 &&
        clientY >= rect.top - 6 &&
        clientY <= rect.bottom + 6
      ) {
        const cardEls = Array.from(
          container.querySelectorAll<HTMLElement>('[data-top-card-id]')
        ).filter((el) => el.dataset.topCardId !== draggedId);

        if (cardEls.length === 0) {
          return { rowId: row.id, index: 0 };
        }

        // Group visible cards by wrapped visual line (top within 28px)
        const cardsWithRect = cardEls.map((el, idx) => ({
          idx,
          rect: el.getBoundingClientRect(),
        }));

        const lines: { top: number; bottom: number; cards: typeof cardsWithRect }[] = [];
        for (const entry of cardsWithRect) {
          const existingLine = lines.find((line) => Math.abs(line.top - entry.rect.top) < 28);
          if (existingLine) {
            existingLine.cards.push(entry);
            existingLine.bottom = Math.max(existingLine.bottom, entry.rect.bottom);
          } else {
            lines.push({
              top: entry.rect.top,
              bottom: entry.rect.bottom,
              cards: [entry],
            });
          }
        }

        // Find the visual line closest vertically to clientY
        let bestLine = lines[0];
        let bestDist = Infinity;
        for (const line of lines) {
          const centerY = (line.top + line.bottom) / 2;
          const dist = Math.abs(clientY - centerY);
          if (dist < bestDist) {
            bestDist = dist;
            bestLine = line;
          }
        }

        // Within that line, find the first card whose horizontal midpoint is right of clientX
        for (const card of bestLine.cards) {
          const midX = card.rect.left + card.rect.width / 2;
          if (clientX < midX) {
            return { rowId: row.id, index: card.idx };
          }
        }

        // Otherwise insert right after the last card of that visual line
        const lastInLine = bestLine.cards[bestLine.cards.length - 1];
        return { rowId: row.id, index: lastInLine.idx + 1 };
      }
    }

    // 2. Check the unranked pool container (allows dragging back out of a tier row)
    const poolEl = poolDropRef.current;
    if (poolEl) {
      const rect = poolEl.getBoundingClientRect();
      if (
        clientX >= rect.left - 8 &&
        clientX <= rect.right + 8 &&
        clientY >= rect.top - 8 &&
        clientY <= rect.bottom + 8
      ) {
        return { rowId: null, index: 0 };
      }
    }

    return null;
  };

  // Global pointer event listeners for zero-lag drag-and-drop
  useEffect(() => {
    const finishDrag = (commit: boolean) => {
      const currentDrag = activeDragRef.current;
      const currentDrop = dropTargetRef.current;

      pendingDragRef.current = null;
      activeDragRef.current = null;
      dropTargetRef.current = null;

      document.body.style.userSelect = '';
      document.body.style.cursor = '';

      if (currentDrag) {
        setActiveDrag(null);
        setDropTarget(null);

        if (commit && currentDrop) {
          latestMoveRef.current(currentDrag.itemId, currentDrop.rowId, currentDrop.index);
        }

        // Keep click suppressed briefly so the mouseup doesn't fire card onClick
        suppressClickRef.current = true;
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            suppressClickRef.current = false;
          }, 40);
        });
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      if (pending && !activeDragRef.current) {
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (dist >= DRAG_THRESHOLD_PX) {
          const started: ActiveDragInfo = {
            itemId: pending.itemId,
            sourceRowId: pending.sourceRowId,
            offsetX: pending.offsetX,
            offsetY: pending.offsetY,
            width: pending.width,
            height: pending.height,
            initialX: e.clientX - pending.offsetX,
            initialY: e.clientY - pending.offsetY,
          };
          activeDragRef.current = started;
          setActiveDrag(started);
          document.body.style.userSelect = 'none';
          document.body.style.cursor = 'grabbing';

          const initialTarget = computeDropTarget(e.clientX, e.clientY, started.itemId);
          dropTargetRef.current = initialTarget;
          setDropTarget(initialTarget);
        }
        return;
      }

      const dragging = activeDragRef.current;
      if (!dragging) return;

      // Instantaneous compositor transform update (zero React render lag)
      if (overlayRef.current) {
        const x = e.clientX - dragging.offsetX;
        const y = e.clientY - dragging.offsetY;
        overlayRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.04)`;
      }

      // Gentle auto-scroll near edges of scroll container
      const scroller = scrollContainerRef.current;
      if (scroller) {
        const rect = scroller.getBoundingClientRect();
        const edgeZone = 56;
        if (e.clientY < rect.top + edgeZone) {
          scroller.scrollTop -= 12;
        } else if (e.clientY > rect.bottom - edgeZone) {
          scroller.scrollTop += 12;
        }
      }

      // Update drop target only when target row or index changes
      const nextTarget = computeDropTarget(e.clientX, e.clientY, dragging.itemId);
      const prev = dropTargetRef.current;
      const changed =
        prev?.rowId !== nextTarget?.rowId || prev?.index !== nextTarget?.index;
      if (changed) {
        dropTargetRef.current = nextTarget;
        setDropTarget(nextTarget);
      }
    };

    const onPointerUp = () => {
      if (pendingDragRef.current || activeDragRef.current) {
        finishDrag(true);
      }
    };

    const onPointerCancel = () => {
      if (pendingDragRef.current || activeDragRef.current) {
        finishDrag(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && activeDragRef.current) {
        e.preventDefault();
        e.stopPropagation();
        finishDrag(false);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown, true);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [sortedRows]);

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    itemId: string,
    sourceRowId: string | null
  ) => {
    if (e.button !== 0) return;
    // Let clicks on nested interactive buttons (e.g. lightbox zoom button) behave normally
    const targetEl = e.target as HTMLElement;
    if (targetEl.closest('[data-no-drag="true"]')) return;

    const rect = e.currentTarget.getBoundingClientRect();
    pendingDragRef.current = {
      itemId,
      sourceRowId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
      pointerId: e.pointerId,
    };
  };

  const handleCardClick = (item: Item) => {
    if (suppressClickRef.current) return;
    onOpenItem(item);
  };

  const startInlineRename = (row: TopTierRow) => {
    setInlineEditRowId(row.id);
    setInlineEditTitle(row.title);
  };

  const commitInlineRename = async (row: TopTierRow) => {
    const trimmed = inlineEditTitle.trim();
    setInlineEditRowId(null);
    if (!trimmed || trimmed === row.title) return;
    await onQuickSaveRow({
      id: row.id,
      categoryId: row.categoryId,
      title: trimmed,
      color: row.color,
    });
  };

  const renderTierCardContent = (item: Item, isOverlay = false) => {
    const primaryImage = item.images[0];
    return (
      <>
        {/* Compact Thumbnail */}
        <div
          className={`relative aspect-[16/10] w-full overflow-hidden border-b bg-ks-chrome ${
            item.isTaboo ? 'border-rose-500/25' : 'border-ks-border'
          }`}
        >
          {primaryImage ? (
            <img
              src={primaryImage.dataUrl}
              alt={item.title}
              draggable={false}
              referrerPolicy="no-referrer"
              className="pointer-events-none h-full w-full select-none object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-ks-surface text-ks-faint">
              <ImageIcon className="h-5 w-5" />
            </div>
          )}

          {item.isOwned && (
            <span className="pointer-events-none absolute left-1.5 top-1.5 flex items-center gap-0.5 rounded-[4px] border border-ks-accent-border bg-ks-badge-bg px-1 py-0.5 text-[10px] font-medium text-ks-accent-fg">
              <Check className="h-2.5 w-2.5 stroke-[2.5]" />
              <span>{t('tops.ownedShort')}</span>
            </span>
          )}

          {item.images.length > 1 && (
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 flex items-center gap-0.5 rounded-[3px] border border-ks-border bg-ks-badge-bg px-1 py-0.5 font-mono text-[9px] tabular-nums text-ks-text">
              <Images className="h-2.5 w-2.5 text-ks-accent-fg" />
              <span>{item.images.length}</span>
            </span>
          )}

          {/* Quick Lightbox preview trigger on hover (non-draggable button) */}
          {primaryImage && !isOverlay && (
            <button
              type="button"
              data-no-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                onOpenLightbox(item.images, 0, item);
              }}
              title={t('tops.openPhotoTitle')}
              aria-label={t('tops.openPhotoAria', { title: item.title })}
              className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-[4px] border border-ks-border-strong bg-ks-badge-bg text-ks-text opacity-0 transition-opacity duration-[150ms] hover:border-ks-accent hover:text-ks-accent-fg group-hover:opacity-100 focus-visible:opacity-100"
            >
              <ImageIcon className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Compact Body */}
        <div className="flex flex-1 flex-col justify-between gap-1.5 p-2.5">
          <div className="line-clamp-2 text-[12px] font-semibold leading-snug text-ks-text">
            {item.title}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 pt-0.5">
            {/* Compact reactions */}
            <div className="flex items-center gap-1 font-mono text-[10px] tabular-nums">
              {item.isTaboo ? (
                <span className="rounded-[3px] border border-rose-500/35 bg-rose-500/10 px-1 py-0.5 font-sans text-[10px] text-rose-600 dark:text-rose-300">
                  {t('tops.tabooBadge')}
                </span>
              ) : (
                <>
                  {item.loveLevel > 0 && (
                    <span className="rounded-[3px] border border-ks-border bg-ks-surface-2 px-1 py-0.5 text-ks-text-2">
                      ❤️{item.loveLevel}
                    </span>
                  )}
                  {item.fireLevel > 0 && (
                    <span className="rounded-[3px] border border-ks-border bg-ks-surface-2 px-1 py-0.5 text-ks-text-2">
                      🔥{item.fireLevel}
                    </span>
                  )}
                  {item.isMaybe && (
                    <span className="rounded-[3px] border border-ks-border bg-ks-surface-2 px-1 py-0.5">
                      🤍
                    </span>
                  )}
                </>
              )}
            </div>

            {item.price && (
              <span className="rounded-[3px] border border-ks-border bg-ks-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-ks-text">
                {item.price}
              </span>
            )}
          </div>
        </div>
      </>
    );
  };

  return (
    <div
      ref={scrollContainerRef}
      className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-ks-bg px-5 py-5"
    >
      {/* Top Board Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold text-ks-text">
              {scopeCategoryId === null
                ? t('tops.globalTitle')
                : t('tops.scopedTitle', { name: scopeTitle ?? '' })}
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-ks-subtle">
              {t('tops.statsLabel', {
                rowsCount: sortedRows.length,
                rowsUnit: pluralizeByLang(
                  sortedRows.length,
                  language,
                  t('common.rowSingular'),
                  t('common.rowFew'),
                  t('common.rowMany')
                ),
                placedCount: placedIds.size,
              })}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] text-ks-muted">{t('tops.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onAddItem}
            className="flex h-8 items-center gap-1.5 rounded-[6px] border border-ks-border bg-ks-surface px-3 text-[12px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-2"
          >
            <Plus className="h-3.5 w-3.5 text-ks-accent-fg" />
            <span className="whitespace-nowrap">{t('tops.addItem')}</span>
          </button>

          <button
            type="button"
            onClick={onAddRow}
            className="flex h-8 items-center gap-1.5 rounded-[6px] bg-ks-accent px-3.5 text-[12px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            <span className="whitespace-nowrap">{t('tops.addRow')}</span>
          </button>
        </div>
      </div>

      {/* Tier Rows List */}
      {sortedRows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-[8px] border border-dashed border-ks-border bg-ks-surface/50 px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-[8px] border border-ks-border bg-ks-surface-2 text-ks-accent-fg">
            <Trophy className="h-5 w-5" />
          </div>
          <h3 className="mt-3.5 text-[15px] font-semibold text-ks-text">
            {t('tops.emptyTitle')}
          </h3>
          <p className="mt-1 max-w-md text-[13px] leading-relaxed text-ks-muted">
            {t('tops.emptyDescription')}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onAddRow}
              className="flex h-8 items-center gap-1.5 rounded-[6px] bg-ks-accent px-3.5 text-[12px] font-semibold text-ks-accent-text transition-colors duration-[170ms] hover:bg-ks-accent-hover"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>{t('tops.addRow')}</span>
            </button>
            <button
              type="button"
              onClick={() => void onCreateDefaultRows()}
              className="flex h-8 items-center gap-1.5 rounded-[6px] border border-ks-border bg-ks-surface-2 px-3.5 text-[12px] font-medium text-ks-text transition-colors duration-[170ms] hover:border-ks-border-strong hover:bg-ks-surface-3"
            >
              <Layers className="h-3.5 w-3.5 text-ks-accent-fg" />
              <span>{t('tops.createDefaultRows')}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {sortedRows.map((row, rowIdx) => {
            const rowItems = row.itemIds
              .map((id) => itemMap.get(id))
              .filter((item): item is Item => Boolean(item));
            const visibleRowItems = activeDrag
              ? rowItems.filter((i) => i.id !== activeDrag.itemId)
              : rowItems;

            const isRowDropActive = Boolean(
              activeDrag && dropTarget && dropTarget.rowId === row.id
            );

            return (
              <section
                key={row.id}
                className={`flex flex-col overflow-hidden rounded-[8px] border bg-ks-surface transition-colors duration-[150ms] md:flex-row ${
                  isRowDropActive
                    ? 'border-ks-accent/75 bg-ks-accent-soft'
                    : 'border-ks-border'
                }`}
              >
                {/* Left Row Header Panel */}
                <div
                  style={{
                    backgroundColor: `${row.color}14`,
                  }}
                  className="flex shrink-0 flex-row items-center justify-between gap-2 border-b border-ks-border p-3 md:w-[196px] md:flex-col md:items-stretch md:justify-between md:border-b-0 md:border-r"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: row.color }}
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      />
                      {inlineEditRowId === row.id ? (
                        <input
                          type="text"
                          autoFocus
                          value={inlineEditTitle}
                          onChange={(e) => setInlineEditTitle(e.target.value)}
                          onBlur={() => void commitInlineRename(row)}
                          onKeyDown={(e) => {
                            if (e.code === 'Enter') {
                              e.preventDefault();
                              void commitInlineRename(row);
                            } else if (e.code === 'Escape') {
                              e.preventDefault();
                              setInlineEditRowId(null);
                            }
                          }}
                          className="h-7 w-full rounded-[4px] border border-ks-accent bg-ks-chrome px-2 text-[13px] font-semibold text-ks-text focus:outline-none"
                        />
                      ) : (
                        <button
                          type="button"
                          onDoubleClick={() => startInlineRename(row)}
                          onClick={() => onEditRow(row)}
                          title={t('tops.editRowTitleTooltip')}
                          className="line-clamp-2 text-left text-[13px] font-semibold leading-snug text-ks-text transition-colors duration-[150ms] hover:text-ks-accent-fg"
                        >
                          {row.title}
                        </button>
                      )}
                    </div>
                    <div className="mt-1 pl-[18px] font-mono text-[11px] tabular-nums text-ks-muted">
                      {rowItems.length}{' '}
                      {pluralizeByLang(
                        rowItems.length,
                        language,
                        t('common.itemSingular'),
                        t('common.itemFew'),
                        t('common.itemMany')
                      )}
                    </div>
                  </div>

                  {/* Row Controls (Reorder Up/Down, Edit Color/Title, Delete) */}
                  <div className="flex shrink-0 items-center gap-1 pt-1">
                    <button
                      type="button"
                      disabled={rowIdx === 0}
                      onClick={() => onReorderRow(row.id, 'up')}
                      title={t('tops.moveRowUp')}
                      aria-label={t('tops.moveRowUp')}
                      className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-ks-border bg-ks-chrome/80 text-ks-muted transition-colors duration-[150ms] hover:border-ks-border-strong hover:text-ks-text disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={rowIdx === sortedRows.length - 1}
                      onClick={() => onReorderRow(row.id, 'down')}
                      title={t('tops.moveRowDown')}
                      aria-label={t('tops.moveRowDown')}
                      className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-ks-border bg-ks-chrome/80 text-ks-muted transition-colors duration-[150ms] hover:border-ks-border-strong hover:text-ks-text disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditRow(row)}
                      title={t('tops.editRowButtonTitle')}
                      aria-label={t('tops.editRowAria', { title: row.title })}
                      className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-ks-border bg-ks-chrome/80 text-ks-muted transition-colors duration-[150ms] hover:border-ks-border-strong hover:text-ks-text"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteRow(row)}
                      title={t('tops.deleteRowTitle')}
                      aria-label={t('tops.deleteRowAria', { title: row.title })}
                      className="flex h-6 w-6 items-center justify-center rounded-[4px] border border-ks-border bg-ks-chrome/80 text-ks-muted transition-colors duration-[150ms] hover:border-red-500/40 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Right Drop Zone for Tier Cards */}
                <div
                  ref={(el) => {
                    if (el) {
                      rowDropRefs.current.set(row.id, el);
                    } else {
                      rowDropRefs.current.delete(row.id);
                    }
                  }}
                  data-top-row-id={row.id}
                  className="flex min-h-[126px] flex-1 flex-wrap items-stretch gap-2.5 p-3"
                >
                  {visibleRowItems.length === 0 ? (
                    <div
                      className={`flex min-h-[100px] w-full items-center justify-center rounded-[6px] border border-dashed text-[12px] transition-colors duration-[150ms] ${
                        isRowDropActive
                          ? 'border-ks-accent bg-ks-accent-soft font-medium text-ks-accent-fg'
                          : 'border-ks-border bg-ks-chrome/40 text-ks-faint'
                      }`}
                    >
                      {isRowDropActive
                        ? t('tops.dropToPlace')
                        : t('tops.dragHerePlaceholder')}
                    </div>
                  ) : (
                    <>
                      {visibleRowItems.map((item, visibleIdx) => {
                        const showSlotBefore =
                          isRowDropActive && dropTarget?.index === visibleIdx;

                        return (
                          <Fragment key={item.id}>
                            {showSlotBefore && (
                              <div
                                aria-hidden="true"
                                className="w-1.5 self-stretch rounded-[3px] bg-ks-accent"
                              />
                            )}
                            <article
                              data-top-card-id={item.id}
                              onPointerDown={(e) => handleCardPointerDown(e, item.id, row.id)}
                              onClick={() => handleCardClick(item)}
                              className={`group relative flex w-[166px] cursor-grab select-none flex-col overflow-hidden rounded-[6px] border transition-colors duration-[150ms] active:cursor-grabbing ${
                                item.isTaboo
                                  ? 'border-rose-500/40 bg-rose-500/[0.06] dark:bg-[#151113] hover:border-rose-400/70'
                                  : 'border-ks-border bg-ks-surface-2 hover:border-ks-border-strong'
                              }`}
                            >
                              {renderTierCardContent(item)}
                            </article>
                          </Fragment>
                        );
                      })}

                      {/* End-of-row insertion indicator */}
                      {isRowDropActive &&
                        dropTarget &&
                        dropTarget.index >= visibleRowItems.length && (
                          <div
                            aria-hidden="true"
                            className="w-1.5 self-stretch rounded-[3px] bg-ks-accent"
                          />
                        )}
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Collapsible Unranked Pool ("Інші / Нерозподілені записи") */}
      <div
        ref={poolDropRef}
        data-unranked-pool="true"
        className={`mt-6 rounded-[8px] border transition-colors duration-[150ms] ${
          activeDrag && dropTarget && dropTarget.rowId === null
            ? 'border-ks-accent/75 bg-ks-accent-soft'
            : 'border-ks-border bg-ks-chrome'
        }`}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => setPoolOpen((prev) => !prev)}
            className="flex flex-1 items-center gap-2 text-left"
          >
            {poolOpen ? (
              <ChevronDown className="h-4 w-4 text-ks-muted" />
            ) : (
              <ChevronRight className="h-4 w-4 text-ks-muted" />
            )}
            <span className="text-[13px] font-semibold text-ks-text">
              {t('tops.unrankedHeading')}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-ks-subtle">
              {unrankedItems.length}
            </span>
          </button>

          {activeDrag && activeDrag.sourceRowId !== null && (
            <span className="text-[11px] font-medium text-ks-accent-fg">
              {t('tops.dragToUnrankHint')}
            </span>
          )}
        </div>

        {poolOpen && (
          <div className="border-t border-ks-border p-3.5">
            {unrankedItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[6px] border border-dashed border-ks-border py-6 text-center text-[12px] text-ks-subtle">
                {items.length === 0 ? (
                  <>
                    <span>{t('tops.noItemsInScope')}</span>
                    <button
                      type="button"
                      onClick={onAddItem}
                      className="mt-2 font-medium text-ks-accent-fg hover:underline"
                    >
                      {t('tops.addFirstItem')}
                    </button>
                  </>
                ) : (
                  <span>{t('tops.allItemsPlaced')}</span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-stretch gap-2.5">
                {unrankedItems.map((item) => {
                  const isBeingDragged = activeDrag?.itemId === item.id;
                  return (
                    <article
                      key={item.id}
                      data-top-card-id={item.id}
                      onPointerDown={(e) => handleCardPointerDown(e, item.id, null)}
                      onClick={() => handleCardClick(item)}
                      className={`group relative flex w-[166px] cursor-grab select-none flex-col overflow-hidden rounded-[6px] border transition-colors duration-[150ms] active:cursor-grabbing ${
                        isBeingDragged
                          ? 'border-dashed border-ks-accent-border opacity-30'
                          : item.isTaboo
                          ? 'border-rose-500/40 bg-rose-500/[0.06] dark:bg-[#151113] hover:border-rose-400/70'
                          : 'border-ks-border bg-ks-surface hover:border-ks-border-strong'
                      }`}
                    >
                      {renderTierCardContent(item)}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Zero-Lag Floating Portal Overlay for Active Dragged Card */}
      {activeDrag &&
        draggedItem &&
        createPortal(
          <div
            ref={overlayRef}
            style={{
              position: 'fixed',
              left: 0,
              top: 0,
              width: `${activeDrag.width}px`,
              transform: `translate3d(${activeDrag.initialX}px, ${activeDrag.initialY}px, 0) scale(1.04)`,
              willChange: 'transform',
              pointerEvents: 'none',
              zIndex: 980,
            }}
            className="flex flex-col overflow-hidden rounded-[6px] border border-ks-accent bg-ks-surface-2 shadow-[0_14px_32px_rgba(0,0,0,0.65)]"
          >
            <div className="pointer-events-none absolute right-1.5 top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-[4px] bg-ks-badge-bg text-ks-accent-fg">
              <GripVertical className="h-3 w-3" />
            </div>
            {renderTierCardContent(draggedItem, true)}
          </div>,
          document.body
        )}
    </div>
  );
}
