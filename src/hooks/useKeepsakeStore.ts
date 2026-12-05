import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createSeedData } from '../storage/seedData';
import type { StorageAdapter } from '../storage/StorageAdapter';
import { getActiveStorageAdapter } from '../storage/storageInstance';
import {
  DEFAULT_REMINDER_DAYS,
  DEFAULT_SETTINGS,
  normalizeCalendarEvent,
  normalizeItem,
  type AccentPreset,
  type AppSettings,
  type CalendarEvent,
  type Category,
  type CategoryTemplate,
  type Item,
  type ItemImage,
  type ItemLink,
  type KeepsakeDatabaseSnapshot,
  type Person,
  type QuickInfoItem,
  type Tag,
  type ToastMessage,
  type TopTierRow,
} from '../types/models';
import { todayIsoDate } from '../utils/date';
import { generateId } from '../utils/id';
import { applyThemeAndAccent, normalizeHexColor } from '../utils/theme';

export interface PersonInput {
  id?: string;
  name: string;
  birthday?: string;
  avatarColor: string;
  avatarImage?: string;
  quickInfo: QuickInfoItem[];
  bioNote?: string;
}

export interface CategoryInput {
  id?: string;
  name: string;
  parentId: string | null;
  template: CategoryTemplate;
  pinned: boolean;
}

export interface TagInput {
  id?: string;
  name: string;
  color: string;
}

export interface TopRowInput {
  id?: string;
  categoryId: string | null;
  title: string;
  color: string;
}

export interface ItemInput {
  id?: string;
  title: string;
  categoryId: string;
  note: string;
  images: ItemImage[];
  links: ItemLink[];
  loveLevel: number;
  fireLevel: number;
  isTaboo: boolean;
  isMaybe: boolean;
  price?: string;
  isOwned: boolean;
  mentionedDate: string;
  tagIds: string[];
}

export interface CalendarEventInput {
  id?: string;
  date: string;
  title: string;
  description: string;
  importance: number;
  locationName?: string;
  locationUrl?: string;
  repeatYearly: boolean;
  reminderDays: number[];
  images: ItemImage[];
  tagIds: string[];
  linkedItemIds: string[];
  isBirthdayLinked?: boolean;
}

export function useKeepsakeStore() {
  const adapterRef = useRef<StorageAdapter>(getActiveStorageAdapter());

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [people, setPeople] = useState<Person[]>([]);
  const [allCategories, setAllCategories] = useState<Category[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [allTopRows, setAllTopRows] = useState<TopTierRow[]>([]);
  const [allCalendarEvents, setAllCalendarEvents] = useState<CalendarEvent[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const hydrateAll = useCallback(async (adapter: StorageAdapter) => {
    const [
      loadedPeople,
      loadedCategories,
      loadedTags,
      loadedItems,
      loadedTopRows,
      loadedCalendarEvents,
      loadedSettings,
    ] = await Promise.all([
      adapter.getPeople(),
      adapter.getAllCategories(),
      adapter.getAllTags(),
      adapter.getAllItems(),
      adapter.getAllTopRows(),
      adapter.getAllCalendarEvents(),
      adapter.getSettings(),
    ]);

    setPeople(loadedPeople);
    setAllCategories(loadedCategories);
    setAllTags(loadedTags);
    setAllItems(loadedItems);
    setAllTopRows(loadedTopRows);
    setAllCalendarEvents(loadedCalendarEvents);
    setSettings(loadedSettings);
    applyThemeAndAccent(loadedSettings.themeMode, loadedSettings.accentColor);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        setIsLoading(true);
        const adapter = adapterRef.current;
        await adapter.init();

        const [
          existingPeople,
          existingTags,
          existingItems,
          existingTopRows,
          existingCalendarEvents,
          existingSettings,
        ] = await Promise.all([
          adapter.getPeople(),
          adapter.getAllTags(),
          adapter.getAllItems(),
          adapter.getAllTopRows(),
          adapter.getAllCalendarEvents(),
          adapter.getSettings(),
        ]);

        if (!existingSettings.seeded && existingPeople.length === 0) {
          const seed = createSeedData();
          for (const person of seed.people) {
            await adapter.savePerson(person);
          }
          for (const category of seed.categories) {
            await adapter.saveCategory(category);
          }
          for (const tag of seed.tags) {
            await adapter.saveTag(tag);
          }
          for (const item of seed.items) {
            await adapter.saveItem(item);
          }
          await adapter.saveTopRowsBulk(seed.topRows);
          for (const ev of seed.calendarEvents) {
            await adapter.saveCalendarEvent(ev);
          }
          await adapter.saveSettings({ ...existingSettings, seeded: true });
        } else {
          // Graceful Stage 1/2/3 -> Stage 4 upgrade for seeded Victoria profile
          const hasSeedVictoria = existingPeople.some(
            (p) => p.id === 'person_viktoria_seed'
          );
          if (hasSeedVictoria) {
            const seed = createSeedData();
            if (existingTags.length === 0) {
              for (const tag of seed.tags) {
                await adapter.saveTag(tag);
              }
            }
            const hasVictoriaGlobalRows = existingTopRows.some(
              (r) => r.personId === 'person_viktoria_seed' && r.categoryId === null
            );
            if (!hasVictoriaGlobalRows) {
              const validItemIds = new Set(existingItems.map((i) => i.id));
              const safeRows = seed.topRows.map((row) => ({
                ...row,
                itemIds: row.itemIds.filter((id) => validItemIds.has(id)),
              }));
              await adapter.saveTopRowsBulk(safeRows);
            }
            const hasVictoriaCalendarEvents = existingCalendarEvents.some(
              (e) => e.personId === 'person_viktoria_seed'
            );
            if (!hasVictoriaCalendarEvents) {
              const validItemIds = new Set(existingItems.map((i) => i.id));
              const validTagIds = new Set(
                (existingTags.length > 0 ? existingTags : seed.tags).map((t) => t.id)
              );
              for (const ev of seed.calendarEvents) {
                await adapter.saveCalendarEvent({
                  ...ev,
                  linkedItemIds: ev.linkedItemIds.filter((id) => validItemIds.has(id)),
                  tagIds: ev.tagIds.filter((id) => validTagIds.has(id)),
                });
              }
            }
          }
          if (!existingSettings.seeded) {
            await adapter.saveSettings({ ...existingSettings, seeded: true });
          }
        }

        if (!cancelled) {
          await hydrateAll(adapter);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : 'Не вдалося відкрити локальне сховище.';
          setError(msg);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, [hydrateAll]);

  const activePerson = useMemo(
    () => people.find((p) => p.id === activePersonId) ?? null,
    [people, activePersonId]
  );

  const activeCategories = useMemo(
    () =>
      activePersonId
        ? allCategories
            .filter((c) => c.personId === activePersonId)
            .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
        : [],
    [allCategories, activePersonId]
  );

  const activeTags = useMemo(
    () =>
      activePersonId
        ? allTags
            .filter((t) => t.personId === activePersonId)
            .sort((a, b) => a.createdAt - b.createdAt)
        : [],
    [allTags, activePersonId]
  );

  const activeItems = useMemo(
    () =>
      activePersonId
        ? allItems
            .filter((i) => i.personId === activePersonId)
            .sort((a, b) => b.updatedAt - a.updatedAt)
        : [],
    [allItems, activePersonId]
  );

  const activeTopRows = useMemo(
    () =>
      activePersonId
        ? allTopRows
            .filter((r) => r.personId === activePersonId)
            .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)
        : [],
    [allTopRows, activePersonId]
  );

  const activeCalendarEvents = useMemo(
    () =>
      activePersonId
        ? allCalendarEvents
            .filter((e) => e.personId === activePersonId)
            .sort((a, b) => a.date.localeCompare(b.date) || b.importance - a.importance)
        : [],
    [allCalendarEvents, activePersonId]
  );

  const countsByPerson = useMemo(() => {
    const map: Record<string, { categories: number; items: number }> = {};
    for (const p of people) {
      map[p.id] = { categories: 0, items: 0 };
    }
    for (const c of allCategories) {
      if (map[c.personId]) map[c.personId].categories += 1;
    }
    for (const i of allItems) {
      if (map[i.personId]) map[i.personId].items += 1;
    }
    return map;
  }, [people, allCategories, allItems]);

  // People actions
  const savePerson = useCallback(
    async (input: PersonInput): Promise<Person> => {
      const adapter = adapterRef.current;
      const now = Date.now();
      const existing = input.id ? people.find((p) => p.id === input.id) : undefined;

      const person: Person = {
        id: existing ? existing.id : generateId('person'),
        name: input.name.trim(),
        birthday: input.birthday?.trim() || undefined,
        avatarColor: input.avatarColor,
        avatarImage: input.avatarImage,
        quickInfo: input.quickInfo
          .map((q) => ({ ...q, label: q.label.trim(), value: q.value.trim() }))
          .filter((q) => q.label.length > 0 && q.value.length > 0),
        bioNote: input.bioNote?.trim() || undefined,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      await adapter.savePerson(person);
      setPeople((prev) =>
        existing
          ? prev.map((p) => (p.id === person.id ? person : p))
          : [...prev, person]
      );

      if (!existing) {
        const starterCat: Category = {
          id: generateId('cat'),
          personId: person.id,
          name: 'Подарунки',
          parentId: null,
          template: 'standard',
          pinned: true,
          order: 0,
          createdAt: now,
          updatedAt: now,
        };
        await adapter.saveCategory(starterCat);
        setAllCategories((prev) => [...prev, starterCat]);
      }

      pushToast(
        existing
          ? `Профіль «${person.name}» оновлено`
          : `Профіль «${person.name}» створено`
      );
      return person;
    },
    [people, pushToast]
  );

  const deletePerson = useCallback(
    async (personId: string) => {
      const adapter = adapterRef.current;
      const target = people.find((p) => p.id === personId);
      await adapter.deletePerson(personId);
      setPeople((prev) => prev.filter((p) => p.id !== personId));
      setAllCategories((prev) => prev.filter((c) => c.personId !== personId));
      setAllTags((prev) => prev.filter((t) => t.personId !== personId));
      setAllItems((prev) => prev.filter((i) => i.personId !== personId));
      setAllTopRows((prev) => prev.filter((r) => r.personId !== personId));
      setAllCalendarEvents((prev) => prev.filter((e) => e.personId !== personId));
      if (activePersonId === personId) {
        setActivePersonId(null);
      }
      if (target) {
        pushToast(`Профіль «${target.name}» видалено`, 'info');
      }
    },
    [people, activePersonId, pushToast]
  );

  // Category actions
  const saveCategory = useCallback(
    async (input: CategoryInput): Promise<Category | null> => {
      if (!activePersonId) return null;
      const adapter = adapterRef.current;
      const now = Date.now();
      const existing = input.id ? allCategories.find((c) => c.id === input.id) : undefined;

      const safeParentId =
        input.parentId && input.parentId !== input.id ? input.parentId : null;

      const personCats = allCategories.filter((c) => c.personId === activePersonId);
      const nextOrder =
        personCats.length > 0 ? Math.max(...personCats.map((c) => c.order)) + 1 : 0;

      const category: Category = {
        id: existing ? existing.id : generateId('cat'),
        personId: activePersonId,
        name: input.name.trim(),
        parentId: safeParentId,
        template: input.template,
        pinned: safeParentId ? false : input.pinned,
        order: existing ? existing.order : nextOrder,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      await adapter.saveCategory(category);
      setAllCategories((prev) =>
        existing
          ? prev.map((c) => (c.id === category.id ? category : c))
          : [...prev, category]
      );
      pushToast(
        existing
          ? `Категорію «${category.name}» оновлено`
          : `Категорію «${category.name}» додано`
      );
      return category;
    },
    [activePersonId, allCategories, pushToast]
  );

  const toggleCategoryPin = useCallback(
    async (categoryId: string) => {
      const adapter = adapterRef.current;
      const target = allCategories.find((c) => c.id === categoryId);
      if (!target) return;
      const updated: Category = {
        ...target,
        pinned: !target.pinned,
        updatedAt: Date.now(),
      };
      await adapter.saveCategory(updated);
      setAllCategories((prev) => prev.map((c) => (c.id === categoryId ? updated : c)));
      pushToast(
        updated.pinned
          ? `«${updated.name}» закріплено на панелі`
          : `«${updated.name}» відкріплено`,
        'info'
      );
    },
    [allCategories, pushToast]
  );

  const deleteCategory = useCallback(
    async (categoryId: string) => {
      const adapter = adapterRef.current;
      const target = allCategories.find((c) => c.id === categoryId);
      await adapter.deleteCategory(categoryId);

      const [freshCats, freshItems, freshTopRows] = await Promise.all([
        adapter.getAllCategories(),
        adapter.getAllItems(),
        adapter.getAllTopRows(),
      ]);
      setAllCategories(freshCats);
      setAllItems(freshItems);
      setAllTopRows(freshTopRows);

      if (target) {
        pushToast(`Категорію «${target.name}» видалено`, 'info');
      }
    },
    [allCategories, pushToast]
  );

  // Tag actions
  const saveTag = useCallback(
    async (input: TagInput): Promise<Tag | null> => {
      if (!activePersonId) return null;
      const trimmedName = input.name.trim();
      if (!trimmedName) return null;

      const adapter = adapterRef.current;
      const existing = input.id ? allTags.find((t) => t.id === input.id) : undefined;

      const duplicate = allTags.find(
        (t) =>
          t.personId === activePersonId &&
          t.id !== existing?.id &&
          t.name.toLowerCase() === trimmedName.toLowerCase()
      );
      if (duplicate) {
        pushToast(`Тег «${duplicate.name}» вже існує`, 'info');
        return duplicate;
      }

      const tag: Tag = {
        id: existing ? existing.id : generateId('tag'),
        personId: activePersonId,
        name: trimmedName,
        color: input.color,
        createdAt: existing ? existing.createdAt : Date.now(),
      };

      await adapter.saveTag(tag);
      setAllTags((prev) =>
        existing ? prev.map((t) => (t.id === tag.id ? tag : t)) : [...prev, tag]
      );
      pushToast(existing ? `Тег «${tag.name}» оновлено` : `Тег «${tag.name}» створено`);
      return tag;
    },
    [activePersonId, allTags, pushToast]
  );

  const deleteTag = useCallback(
    async (tagId: string) => {
      const adapter = adapterRef.current;
      const target = allTags.find((t) => t.id === tagId);
      await adapter.deleteTag(tagId);

      const [freshTags, freshItems, freshEvents] = await Promise.all([
        adapter.getAllTags(),
        adapter.getAllItems(),
        adapter.getAllCalendarEvents(),
      ]);
      setAllTags(freshTags);
      setAllItems(freshItems);
      setAllCalendarEvents(freshEvents);

      if (target) {
        pushToast(`Тег «${target.name}» видалено`, 'info');
      }
    },
    [allTags, pushToast]
  );

  // Item actions
  const saveItem = useCallback(
    async (input: ItemInput): Promise<Item | null> => {
      if (!activePersonId) return null;
      const adapter = adapterRef.current;
      const now = Date.now();
      const existing = input.id ? allItems.find((i) => i.id === input.id) : undefined;

      const cleanedImages: ItemImage[] = input.images
        .filter((img) => img.dataUrl)
        .map((img) => ({
          id: img.id,
          dataUrl: img.dataUrl,
          description: img.description?.trim() || undefined,
        }));

      const cleanedLinks: ItemLink[] = input.links
        .map((lnk) => ({
          id: lnk.id,
          url: lnk.url.trim(),
          label: lnk.label?.trim() || undefined,
        }))
        .filter((lnk) => lnk.url.length > 0);

      const item: Item = normalizeItem({
        id: existing ? existing.id : generateId('item'),
        personId: activePersonId,
        categoryId: input.categoryId,
        title: input.title.trim(),
        note: input.note.trim(),
        imageDataUrl: cleanedImages[0]?.dataUrl,
        images: cleanedImages,
        links: cleanedLinks,
        loveLevel: input.isTaboo ? 0 : input.loveLevel,
        fireLevel: input.isTaboo ? 0 : input.fireLevel,
        isTaboo: input.isTaboo,
        isMaybe: input.isTaboo ? false : input.isMaybe,
        price: input.price?.trim() || undefined,
        isOwned: input.isOwned,
        mentionedDate: input.mentionedDate || todayIsoDate(),
        tagIds: input.tagIds,
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      });

      await adapter.saveItem(item);
      setAllItems((prev) =>
        existing
          ? prev.map((i) => (i.id === item.id ? item : i))
          : [item, ...prev]
      );
      pushToast(existing ? 'Запис оновлено' : 'Запис додано');
      return item;
    },
    [activePersonId, allItems, pushToast]
  );

  const toggleItemOwned = useCallback(
    async (itemId: string) => {
      const adapter = adapterRef.current;
      const target = allItems.find((i) => i.id === itemId);
      if (!target) return;
      const updated: Item = {
        ...target,
        isOwned: !target.isOwned,
        updatedAt: Date.now(),
      };
      await adapter.saveItem(updated);
      setAllItems((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
      pushToast(
        updated.isOwned
          ? `«${updated.title}» позначено як «Вже є / Подаровано»`
          : `Позначку «Вже є» знято`,
        'info'
      );
    },
    [allItems, pushToast]
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      const adapter = adapterRef.current;
      const target = allItems.find((i) => i.id === itemId);
      await adapter.deleteItem(itemId);
      setAllItems((prev) => prev.filter((i) => i.id !== itemId));
      setAllTopRows((prev) =>
        prev.map((row) =>
          row.itemIds.includes(itemId)
            ? { ...row, itemIds: row.itemIds.filter((id) => id !== itemId) }
            : row
        )
      );
      setAllCalendarEvents((prev) =>
        prev.map((ev) =>
          ev.linkedItemIds.includes(itemId)
            ? { ...ev, linkedItemIds: ev.linkedItemIds.filter((id) => id !== itemId) }
            : ev
        )
      );
      if (target) {
        pushToast(`Запис «${target.title}» видалено`, 'info');
      }
    },
    [allItems, pushToast]
  );

  // Top Tier Row actions
  const saveTopRow = useCallback(
    async (input: TopRowInput): Promise<TopTierRow | null> => {
      if (!activePersonId) return null;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return null;

      const adapter = adapterRef.current;
      const now = Date.now();
      const existing = input.id ? allTopRows.find((r) => r.id === input.id) : undefined;

      const scopeRows = allTopRows.filter(
        (r) => r.personId === activePersonId && r.categoryId === input.categoryId
      );
      const nextOrder =
        scopeRows.length > 0 ? Math.max(...scopeRows.map((r) => r.order)) + 1 : 0;

      const row: TopTierRow = {
        id: existing ? existing.id : generateId('toprow'),
        personId: activePersonId,
        categoryId: existing ? existing.categoryId : input.categoryId,
        title: trimmedTitle,
        color: input.color,
        order: existing ? existing.order : nextOrder,
        itemIds: existing ? existing.itemIds : [],
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      };

      await adapter.saveTopRow(row);
      setAllTopRows((prev) =>
        existing ? prev.map((r) => (r.id === row.id ? row : r)) : [...prev, row]
      );
      pushToast(existing ? `Ряд «${row.title}» оновлено` : `Ряд «${row.title}» додано`);
      return row;
    },
    [activePersonId, allTopRows, pushToast]
  );

  const createDefaultTopRows = useCallback(
    async (categoryId: string | null) => {
      if (!activePersonId) return;
      const adapter = adapterRef.current;
      const now = Date.now();
      const presets =
        categoryId === null
          ? [
              { title: 'Горить зараз', color: '#F97316' },
              { title: 'Дуже хочеться', color: '#84CC16' },
              { title: 'На потім', color: '#38BDF8' },
            ]
          : [
              { title: 'Топ-1 (Улюблене)', color: '#84CC16' },
              { title: 'Дуже подобається', color: '#F59E0B' },
              { title: 'Варто звернути увагу', color: '#38BDF8' },
            ];

      const newRows: TopTierRow[] = presets.map((p, idx) => ({
        id: generateId('toprow'),
        personId: activePersonId,
        categoryId,
        title: p.title,
        color: p.color,
        order: idx,
        itemIds: [],
        createdAt: now + idx,
        updatedAt: now + idx,
      }));

      await adapter.saveTopRowsBulk(newRows);
      setAllTopRows((prev) => [...prev, ...newRows]);
      pushToast('Базові ряди створено');
    },
    [activePersonId, pushToast]
  );

  const deleteTopRow = useCallback(
    async (rowId: string) => {
      const adapter = adapterRef.current;
      const target = allTopRows.find((r) => r.id === rowId);
      await adapter.deleteTopRow(rowId);
      setAllTopRows((prev) => prev.filter((r) => r.id !== rowId));
      if (target) {
        pushToast(`Ряд «${target.title}» видалено, записи повернуто до нерозподілених`, 'info');
      }
    },
    [allTopRows, pushToast]
  );

  const reorderTopRow = useCallback(
    async (rowId: string, direction: 'up' | 'down', scopeCategoryId: string | null) => {
      if (!activePersonId) return;
      const scopeRows = allTopRows
        .filter((r) => r.personId === activePersonId && r.categoryId === scopeCategoryId)
        .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);

      const idx = scopeRows.findIndex((r) => r.id === rowId);
      if (idx === -1) return;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= scopeRows.length) return;

      const reordered = [...scopeRows];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(swapIdx, 0, moved);

      const now = Date.now();
      const updatedScope = reordered.map((r, orderIdx) => ({
        ...r,
        order: orderIdx,
        updatedAt: now,
      }));
      const updatedMap = new Map(updatedScope.map((r) => [r.id, r]));

      setAllTopRows((prev) => prev.map((r) => updatedMap.get(r.id) ?? r));
      await adapterRef.current.saveTopRowsBulk(updatedScope);
    },
    [activePersonId, allTopRows]
  );

  const moveItemInTops = useCallback(
    async (
      itemId: string,
      targetRowId: string | null,
      targetIndex: number,
      scopeCategoryId: string | null
    ) => {
      if (!activePersonId) return;
      const now = Date.now();
      const changedRows: TopTierRow[] = [];

      const nextAll = allTopRows.map((row) => {
        if (row.personId !== activePersonId || row.categoryId !== scopeCategoryId) {
          return row;
        }

        const hadItem = row.itemIds.includes(itemId);
        const withoutItem = row.itemIds.filter((id) => id !== itemId);

        if (row.id === targetRowId) {
          const clampedIndex = Math.max(0, Math.min(targetIndex, withoutItem.length));
          const nextIds = [...withoutItem];
          nextIds.splice(clampedIndex, 0, itemId);

          const unchanged =
            nextIds.length === row.itemIds.length &&
            nextIds.every((id, i) => id === row.itemIds[i]);
          if (unchanged) return row;

          const updated: TopTierRow = { ...row, itemIds: nextIds, updatedAt: now };
          changedRows.push(updated);
          return updated;
        }

        if (hadItem) {
          const updated: TopTierRow = { ...row, itemIds: withoutItem, updatedAt: now };
          changedRows.push(updated);
          return updated;
        }

        return row;
      });

      if (changedRows.length === 0) return;

      setAllTopRows(nextAll);
      await adapterRef.current.saveTopRowsBulk(changedRows);
    },
    [activePersonId, allTopRows]
  );

  // Calendar Event actions
  const saveCalendarEvent = useCallback(
    async (input: CalendarEventInput): Promise<CalendarEvent | null> => {
      if (!activePersonId) return null;
      const trimmedTitle = input.title.trim();
      if (!trimmedTitle) return null;

      const adapter = adapterRef.current;
      const now = Date.now();
      const existing = input.id
        ? allCalendarEvents.find((e) => e.id === input.id)
        : undefined;

      const cleanedImages: ItemImage[] = input.images
        .filter((img) => img.dataUrl)
        .map((img) => ({
          id: img.id,
          dataUrl: img.dataUrl,
          description: img.description?.trim() || undefined,
        }));

      const event = normalizeCalendarEvent({
        id: existing ? existing.id : generateId('cal'),
        personId: activePersonId,
        date: input.date || todayIsoDate(),
        title: trimmedTitle,
        description: input.description.trim(),
        importance: input.importance,
        locationName: input.locationName?.trim() || undefined,
        locationUrl: input.locationUrl?.trim() || undefined,
        repeatYearly: input.repeatYearly,
        reminderDays:
          Array.isArray(input.reminderDays)
            ? input.reminderDays
            : [...DEFAULT_REMINDER_DAYS],
        images: cleanedImages,
        tagIds: input.tagIds,
        linkedItemIds: input.linkedItemIds,
        isBirthdayLinked: existing
          ? existing.isBirthdayLinked
          : Boolean(input.isBirthdayLinked),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
      });

      await adapter.saveCalendarEvent(event);
      setAllCalendarEvents((prev) =>
        existing
          ? prev.map((e) => (e.id === event.id ? event : e))
          : [...prev, event]
      );
      pushToast(existing ? `Подію «${event.title}» оновлено` : `Подію «${event.title}» додано`);
      return event;
    },
    [activePersonId, allCalendarEvents, pushToast]
  );

  const deleteCalendarEvent = useCallback(
    async (eventId: string) => {
      const adapter = adapterRef.current;
      const target = allCalendarEvents.find((e) => e.id === eventId);
      await adapter.deleteCalendarEvent(eventId);
      setAllCalendarEvents((prev) => prev.filter((e) => e.id !== eventId));
      if (target) {
        pushToast(`Подію «${target.title}» видалено`, 'info');
      }
    },
    [allCalendarEvents, pushToast]
  );

  // Settings & maintenance
  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const adapter = adapterRef.current;
      const next: AppSettings = { ...settings, ...patch };
      setSettings(next);
      if (patch.themeMode !== undefined || patch.accentColor !== undefined) {
        applyThemeAndAccent(next.themeMode, next.accentColor);
      }
      await adapter.saveSettings(next);
    },
    [settings]
  );

  const saveAccentPreset = useCallback(
    async (rawColor: string, customName?: string): Promise<AccentPreset | null> => {
      const normalized = normalizeHexColor(rawColor);
      if (!normalized) {
        pushToast('Введіть коректний HEX-код кольору (наприклад, #84CC16)', 'error');
        return null;
      }

      const trimmedName = customName?.trim() || normalized;
      const existingSameColor = settings.savedAccentPresets.find(
        (p) => p.color.toUpperCase() === normalized
      );

      if (existingSameColor) {
        const updatedPresets = settings.savedAccentPresets.map((p) =>
          p.id === existingSameColor.id ? { ...p, name: trimmedName } : p
        );
        await updateSettings({
          accentColor: normalized,
          savedAccentPresets: updatedPresets,
        });
        pushToast(`Шаблон «${trimmedName}» оновлено`);
        return { ...existingSameColor, name: trimmedName };
      }

      const preset: AccentPreset = {
        id: generateId('accent'),
        name: trimmedName,
        color: normalized,
      };
      await updateSettings({
        accentColor: normalized,
        savedAccentPresets: [...settings.savedAccentPresets, preset],
      });
      pushToast(`Шаблон кольору «${preset.name}» збережено`);
      return preset;
    },
    [settings.savedAccentPresets, updateSettings, pushToast]
  );

  const deleteAccentPreset = useCallback(
    async (presetId: string) => {
      const target = settings.savedAccentPresets.find((p) => p.id === presetId);
      const nextPresets = settings.savedAccentPresets.filter((p) => p.id !== presetId);
      await updateSettings({ savedAccentPresets: nextPresets });
      if (target) {
        pushToast(`Шаблон «${target.name}» видалено`, 'info');
      }
    },
    [settings.savedAccentPresets, updateSettings, pushToast]
  );

  const exportBackup = useCallback(async (): Promise<KeepsakeDatabaseSnapshot> => {
    return adapterRef.current.exportSnapshot();
  }, []);

  const resetDemoData = useCallback(async () => {
    const adapter = adapterRef.current;
    await adapter.clearAll();
    const seed = createSeedData();
    for (const person of seed.people) {
      await adapter.savePerson(person);
    }
    for (const category of seed.categories) {
      await adapter.saveCategory(category);
    }
    for (const tag of seed.tags) {
      await adapter.saveTag(tag);
    }
    for (const item of seed.items) {
      await adapter.saveItem(item);
    }
    await adapter.saveTopRowsBulk(seed.topRows);
    for (const ev of seed.calendarEvents) {
      await adapter.saveCalendarEvent(ev);
    }
    await adapter.saveSettings({ ...DEFAULT_SETTINGS, seeded: true });
    await hydrateAll(adapter);
    setActivePersonId(null);
    pushToast('Демо-дані відновлено', 'info');
  }, [hydrateAll, pushToast]);

  return {
    adapter: adapterRef.current,
    isLoading,
    error,
    people,
    countsByPerson,
    activePersonId,
    activePerson,
    setActivePersonId,
    activeCategories,
    activeTags,
    activeItems,
    activeTopRows,
    activeCalendarEvents,
    settings,
    toasts,
    pushToast,
    dismissToast,
    savePerson,
    deletePerson,
    saveCategory,
    toggleCategoryPin,
    deleteCategory,
    saveTag,
    deleteTag,
    saveItem,
    toggleItemOwned,
    deleteItem,
    saveTopRow,
    createDefaultTopRows,
    deleteTopRow,
    reorderTopRow,
    moveItemInTops,
    saveCalendarEvent,
    deleteCalendarEvent,
    updateSettings,
    saveAccentPreset,
    deleteAccentPreset,
    exportBackup,
    resetDemoData,
  };
}
