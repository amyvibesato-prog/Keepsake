import {
  DEFAULT_SETTINGS,
  normalizeCalendarEvent,
  normalizeItem,
  type AppSettings,
  type CalendarEvent,
  type Category,
  type Item,
  type KeepsakeDatabaseSnapshot,
  type Person,
  type Tag,
  type TopTierRow,
} from '../types/models';
import type { StorageAdapter } from './StorageAdapter';

interface FileSystemWritableFileStreamLike {
  write(data: string): Promise<void>;
  close(): Promise<void>;
}

interface FileSystemFileHandleLike {
  getFile(): Promise<File>;
  createWritable(): Promise<FileSystemWritableFileStreamLike>;
}

interface FileSystemDirectoryHandleLike {
  name: string;
  getFileHandle(
    name: string,
    options?: { create?: boolean }
  ): Promise<FileSystemFileHandleLike>;
}

interface WindowWithFS extends Window {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandleLike>;
}

const DATA_FILENAME = 'keepsake-vault.json';

/**
 * FileSystemAdapter scaffold implementing the same StorageAdapter interface
 * using the browser File System Access API.
 *
 * Desktop / Electron migration note:
 * Replace `readVault()` and `writeVault()` with Electron IPC calls
 * (`window.electronFS.readVault()` / `window.electronFS.writeVault()`) to move
 * to native desktop filesystem persistence without changing any React code.
 */
export class FileSystemAdapter implements StorageAdapter {
  readonly id = 'filesystem' as const;
  readonly label = 'File System API (Локальна тека)';
  readonly shortLabel = 'File System';
  readonly description =
    'Адаптер для збереження даних у локальній теці (File System Access API / готовий до заміни на Electron Native FS).';

  private directoryHandle: FileSystemDirectoryHandleLike | null = null;
  private cache: KeepsakeDatabaseSnapshot | null = null;

  static isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return typeof (window as WindowWithFS).showDirectoryPicker === 'function';
  }

  getDirectoryName(): string | null {
    return this.directoryHandle?.name ?? null;
  }

  async connectDirectory(): Promise<string> {
    const win = window as WindowWithFS;
    if (typeof win.showDirectoryPicker !== 'function') {
      throw new Error('File System Access API не підтримується в цьому браузері або вікні.');
    }
    this.directoryHandle = await win.showDirectoryPicker({ mode: 'readwrite' });
    this.cache = await this.readVault();
    return this.directoryHandle.name;
  }

  async init(): Promise<void> {
    if (!this.directoryHandle) {
      this.cache = this.createEmptySnapshot();
      return;
    }
    this.cache = await this.readVault();
  }

  private createEmptySnapshot(): KeepsakeDatabaseSnapshot {
    return {
      version: 4,
      exportedAt: Date.now(),
      people: [],
      categories: [],
      tags: [],
      items: [],
      topRows: [],
      calendarEvents: [],
      settings: { ...DEFAULT_SETTINGS, activeStorage: 'filesystem' },
    };
  }

  private async ensureCache(): Promise<KeepsakeDatabaseSnapshot> {
    if (!this.cache) {
      await this.init();
    }
    return this.cache!;
  }

  private async readVault(): Promise<KeepsakeDatabaseSnapshot> {
    if (!this.directoryHandle) {
      return this.createEmptySnapshot();
    }
    try {
      const fileHandle = await this.directoryHandle.getFileHandle(DATA_FILENAME, {
        create: true,
      });
      const file = await fileHandle.getFile();
      const text = await file.text();
      if (!text.trim()) {
        return this.createEmptySnapshot();
      }
      const parsed = JSON.parse(text) as KeepsakeDatabaseSnapshot;
      return {
        ...this.createEmptySnapshot(),
        ...parsed,
        tags: Array.isArray(parsed.tags) ? parsed.tags : [],
        items: Array.isArray(parsed.items) ? parsed.items.map(normalizeItem) : [],
        topRows: Array.isArray(parsed.topRows) ? parsed.topRows : [],
        calendarEvents: Array.isArray(parsed.calendarEvents)
          ? parsed.calendarEvents.map(normalizeCalendarEvent)
          : [],
        settings: { ...DEFAULT_SETTINGS, ...parsed.settings, activeStorage: 'filesystem' },
      };
    } catch {
      return this.createEmptySnapshot();
    }
  }

  private async writeVault(snapshot: KeepsakeDatabaseSnapshot): Promise<void> {
    this.cache = { ...snapshot, exportedAt: Date.now() };
    if (!this.directoryHandle) {
      return;
    }
    const fileHandle = await this.directoryHandle.getFileHandle(DATA_FILENAME, {
      create: true,
    });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(this.cache, null, 2));
    await writable.close();
  }

  async getPeople(): Promise<Person[]> {
    const vault = await this.ensureCache();
    return [...vault.people].sort((a, b) => a.createdAt - b.createdAt);
  }

  async savePerson(person: Person): Promise<void> {
    const vault = await this.ensureCache();
    const exists = vault.people.some((p) => p.id === person.id);
    const people = exists
      ? vault.people.map((p) => (p.id === person.id ? person : p))
      : [...vault.people, person];
    await this.writeVault({ ...vault, people });
  }

  async deletePerson(personId: string): Promise<void> {
    const vault = await this.ensureCache();
    await this.writeVault({
      ...vault,
      people: vault.people.filter((p) => p.id !== personId),
      categories: vault.categories.filter((c) => c.personId !== personId),
      tags: vault.tags.filter((t) => t.personId !== personId),
      items: vault.items.filter((i) => i.personId !== personId),
      topRows: vault.topRows.filter((r) => r.personId !== personId),
      calendarEvents: vault.calendarEvents.filter((e) => e.personId !== personId),
    });
  }

  async getCategories(personId: string): Promise<Category[]> {
    const vault = await this.ensureCache();
    return vault.categories
      .filter((c) => c.personId === personId)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async getAllCategories(): Promise<Category[]> {
    const vault = await this.ensureCache();
    return [...vault.categories].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async saveCategory(category: Category): Promise<void> {
    const vault = await this.ensureCache();
    const exists = vault.categories.some((c) => c.id === category.id);
    const categories = exists
      ? vault.categories.map((c) => (c.id === category.id ? category : c))
      : [...vault.categories, category];
    await this.writeVault({ ...vault, categories });
  }

  async deleteCategory(categoryId: string): Promise<void> {
    const vault = await this.ensureCache();
    const idsToDelete = new Set<string>([categoryId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const cat of vault.categories) {
        if (cat.parentId && idsToDelete.has(cat.parentId) && !idsToDelete.has(cat.id)) {
          idsToDelete.add(cat.id);
          changed = true;
        }
      }
    }
    const now = Date.now();
    await this.writeVault({
      ...vault,
      categories: vault.categories.filter((c) => !idsToDelete.has(c.id)),
      items: vault.items.map((item) =>
        idsToDelete.has(item.categoryId)
          ? { ...item, categoryId: '', updatedAt: now }
          : item
      ),
      topRows: vault.topRows.filter((r) => !(r.categoryId && idsToDelete.has(r.categoryId))),
    });
  }

  async getTags(personId: string): Promise<Tag[]> {
    const vault = await this.ensureCache();
    return vault.tags
      .filter((t) => t.personId === personId)
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  async getAllTags(): Promise<Tag[]> {
    const vault = await this.ensureCache();
    return [...vault.tags].sort((a, b) => a.createdAt - b.createdAt);
  }

  async saveTag(tag: Tag): Promise<void> {
    const vault = await this.ensureCache();
    const exists = vault.tags.some((t) => t.id === tag.id);
    const tags = exists
      ? vault.tags.map((t) => (t.id === tag.id ? tag : t))
      : [...vault.tags, tag];
    await this.writeVault({ ...vault, tags });
  }

  async deleteTag(tagId: string): Promise<void> {
    const vault = await this.ensureCache();
    const now = Date.now();
    await this.writeVault({
      ...vault,
      tags: vault.tags.filter((t) => t.id !== tagId),
      items: vault.items.map((item) =>
        item.tagIds.includes(tagId)
          ? { ...item, tagIds: item.tagIds.filter((id) => id !== tagId), updatedAt: now }
          : item
      ),
      calendarEvents: vault.calendarEvents.map((ev) =>
        ev.tagIds.includes(tagId)
          ? { ...ev, tagIds: ev.tagIds.filter((id) => id !== tagId), updatedAt: now }
          : ev
      ),
    });
  }

  async getItems(personId: string): Promise<Item[]> {
    const vault = await this.ensureCache();
    return vault.items
      .filter((i) => i.personId === personId)
      .map(normalizeItem)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getAllItems(): Promise<Item[]> {
    const vault = await this.ensureCache();
    return vault.items.map(normalizeItem).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async saveItem(item: Item): Promise<void> {
    const vault = await this.ensureCache();
    const normalized = normalizeItem(item);
    const exists = vault.items.some((i) => i.id === normalized.id);
    const items = exists
      ? vault.items.map((i) => (i.id === normalized.id ? normalized : i))
      : [...vault.items, normalized];
    await this.writeVault({ ...vault, items });
  }

  async deleteItem(itemId: string): Promise<void> {
    const vault = await this.ensureCache();
    const now = Date.now();
    await this.writeVault({
      ...vault,
      items: vault.items.filter((i) => i.id !== itemId),
      topRows: vault.topRows.map((row) =>
        row.itemIds.includes(itemId)
          ? { ...row, itemIds: row.itemIds.filter((id) => id !== itemId), updatedAt: now }
          : row
      ),
      calendarEvents: vault.calendarEvents.map((ev) =>
        ev.linkedItemIds.includes(itemId)
          ? {
              ...ev,
              linkedItemIds: ev.linkedItemIds.filter((id) => id !== itemId),
              updatedAt: now,
            }
          : ev
      ),
    });
  }

  async getTopRows(personId: string): Promise<TopTierRow[]> {
    const vault = await this.ensureCache();
    return vault.topRows
      .filter((r) => r.personId === personId)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async getAllTopRows(): Promise<TopTierRow[]> {
    const vault = await this.ensureCache();
    return [...vault.topRows].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async saveTopRow(row: TopTierRow): Promise<void> {
    const vault = await this.ensureCache();
    const exists = vault.topRows.some((r) => r.id === row.id);
    const topRows = exists
      ? vault.topRows.map((r) => (r.id === row.id ? row : r))
      : [...vault.topRows, row];
    await this.writeVault({ ...vault, topRows });
  }

  async saveTopRowsBulk(rows: TopTierRow[]): Promise<void> {
    if (rows.length === 0) return;
    const vault = await this.ensureCache();
    const map = new Map(vault.topRows.map((r) => [r.id, r]));
    for (const row of rows) {
      map.set(row.id, row);
    }
    await this.writeVault({ ...vault, topRows: Array.from(map.values()) });
  }

  async deleteTopRow(rowId: string): Promise<void> {
    const vault = await this.ensureCache();
    await this.writeVault({
      ...vault,
      topRows: vault.topRows.filter((r) => r.id !== rowId),
    });
  }

  async getCalendarEvents(personId: string): Promise<CalendarEvent[]> {
    const vault = await this.ensureCache();
    return vault.calendarEvents
      .filter((e) => e.personId === personId)
      .map(normalizeCalendarEvent)
      .sort((a, b) => a.date.localeCompare(b.date) || b.importance - a.importance);
  }

  async getAllCalendarEvents(): Promise<CalendarEvent[]> {
    const vault = await this.ensureCache();
    return vault.calendarEvents
      .map(normalizeCalendarEvent)
      .sort((a, b) => a.date.localeCompare(b.date) || b.importance - a.importance);
  }

  async saveCalendarEvent(event: CalendarEvent): Promise<void> {
    const vault = await this.ensureCache();
    const normalized = normalizeCalendarEvent(event);
    const exists = vault.calendarEvents.some((e) => e.id === normalized.id);
    const calendarEvents = exists
      ? vault.calendarEvents.map((e) => (e.id === normalized.id ? normalized : e))
      : [...vault.calendarEvents, normalized];
    await this.writeVault({ ...vault, calendarEvents });
  }

  async deleteCalendarEvent(eventId: string): Promise<void> {
    const vault = await this.ensureCache();
    await this.writeVault({
      ...vault,
      calendarEvents: vault.calendarEvents.filter((e) => e.id !== eventId),
    });
  }

  async getSettings(): Promise<AppSettings> {
    const vault = await this.ensureCache();
    return {
      ...DEFAULT_SETTINGS,
      ...vault.settings,
      themeMode: vault.settings?.themeMode === 'light' ? 'light' : 'dark',
      language: vault.settings?.language === 'en' ? 'en' : 'uk',
      accentColor:
        typeof vault.settings?.accentColor === 'string' && vault.settings.accentColor.trim()
          ? vault.settings.accentColor.trim()
          : DEFAULT_SETTINGS.accentColor,
      savedAccentPresets: Array.isArray(vault.settings?.savedAccentPresets)
        ? vault.settings.savedAccentPresets.filter(
            (p) => p && typeof p.id === 'string' && typeof p.color === 'string'
          )
        : [],
    };
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const vault = await this.ensureCache();
    await this.writeVault({ ...vault, settings });
  }

  async exportSnapshot(): Promise<KeepsakeDatabaseSnapshot> {
    return this.ensureCache();
  }

  async importSnapshot(snapshot: KeepsakeDatabaseSnapshot): Promise<void> {
    await this.writeVault({
      ...snapshot,
      tags: snapshot.tags ?? [],
      items: snapshot.items.map(normalizeItem),
      topRows: snapshot.topRows ?? [],
      calendarEvents: (snapshot.calendarEvents ?? []).map(normalizeCalendarEvent),
    });
  }

  async clearAll(): Promise<void> {
    await this.writeVault(this.createEmptySnapshot());
  }
}
