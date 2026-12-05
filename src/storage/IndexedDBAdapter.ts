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

const DB_NAME = 'keepsake_local_db';
const DB_VERSION = 4;

const STORES = {
  PEOPLE: 'people',
  CATEGORIES: 'categories',
  TAGS: 'tags',
  ITEMS: 'items',
  TOP_ROWS: 'topRows',
  CALENDAR_EVENTS: 'calendarEvents',
  SETTINGS: 'settings',
} as const;

const SETTINGS_KEY = 'app_settings';

interface SettingsRecord {
  key: string;
  value: AppSettings;
}

export class IndexedDBAdapter implements StorageAdapter {
  readonly id = 'indexeddb' as const;
  readonly label = 'IndexedDB (Локальне сховище браузера)';
  readonly shortLabel = 'IndexedDB';
  readonly description =
    'Офлайн-сховище браузера з миттєвим збереженням даних, зображень, тегів, категорій і топів на вашому пристрої.';

  private dbPromise: Promise<IDBDatabase> | null = null;

  async init(): Promise<void> {
    await this.getDb();
  }

  private getDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB недоступна у цьому середовищі.'));
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORES.PEOPLE)) {
          db.createObjectStore(STORES.PEOPLE, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(STORES.CATEGORIES)) {
          const catStore = db.createObjectStore(STORES.CATEGORIES, { keyPath: 'id' });
          catStore.createIndex('by_person', 'personId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.TAGS)) {
          const tagStore = db.createObjectStore(STORES.TAGS, { keyPath: 'id' });
          tagStore.createIndex('by_person', 'personId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.ITEMS)) {
          const itemStore = db.createObjectStore(STORES.ITEMS, { keyPath: 'id' });
          itemStore.createIndex('by_person', 'personId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.TOP_ROWS)) {
          const topRowsStore = db.createObjectStore(STORES.TOP_ROWS, { keyPath: 'id' });
          topRowsStore.createIndex('by_person', 'personId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.CALENDAR_EVENTS)) {
          const eventsStore = db.createObjectStore(STORES.CALENDAR_EVENTS, { keyPath: 'id' });
          eventsStore.createIndex('by_person', 'personId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
          db.createObjectStore(STORES.SETTINGS, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error('Помилка ініціалізації IndexedDB.'));
    });

    return this.dbPromise;
  }

  private runRequest<T>(req: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Помилка запиту IndexedDB.'));
    });
  }

  private awaitTransaction(tx: IDBTransaction): Promise<void> {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Помилка транзакції IndexedDB.'));
      tx.onabort = () => reject(tx.error ?? new Error('Транзакцію IndexedDB скасовано.'));
    });
  }

  async getPeople(): Promise<Person[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.PEOPLE, 'readonly');
    const people = await this.runRequest<Person[]>(tx.objectStore(STORES.PEOPLE).getAll());
    return people.sort((a, b) => a.createdAt - b.createdAt);
  }

  async savePerson(person: Person): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.PEOPLE, 'readwrite');
    tx.objectStore(STORES.PEOPLE).put(person);
    await this.awaitTransaction(tx);
  }

  async deletePerson(personId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(
      [
        STORES.PEOPLE,
        STORES.CATEGORIES,
        STORES.TAGS,
        STORES.ITEMS,
        STORES.TOP_ROWS,
        STORES.CALENDAR_EVENTS,
      ],
      'readwrite'
    );

    tx.objectStore(STORES.PEOPLE).delete(personId);

    for (const storeName of [
      STORES.CATEGORIES,
      STORES.TAGS,
      STORES.ITEMS,
      STORES.TOP_ROWS,
      STORES.CALENDAR_EVENTS,
    ]) {
      const store = tx.objectStore(storeName);
      const keys = await this.runRequest<IDBValidKey[]>(
        store.index('by_person').getAllKeys(personId)
      );
      for (const key of keys) {
        store.delete(key);
      }
    }

    await this.awaitTransaction(tx);
  }

  async getCategories(personId: string): Promise<Category[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.CATEGORIES, 'readonly');
    const list = await this.runRequest<Category[]>(
      tx.objectStore(STORES.CATEGORIES).index('by_person').getAll(personId)
    );
    return list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async getAllCategories(): Promise<Category[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.CATEGORIES, 'readonly');
    const list = await this.runRequest<Category[]>(tx.objectStore(STORES.CATEGORIES).getAll());
    return list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async saveCategory(category: Category): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.CATEGORIES, 'readwrite');
    tx.objectStore(STORES.CATEGORIES).put(category);
    await this.awaitTransaction(tx);
  }

  async deleteCategory(categoryId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(
      [STORES.CATEGORIES, STORES.ITEMS, STORES.TOP_ROWS],
      'readwrite'
    );
    const catStore = tx.objectStore(STORES.CATEGORIES);
    const itemStore = tx.objectStore(STORES.ITEMS);
    const topRowsStore = tx.objectStore(STORES.TOP_ROWS);

    const allCats = await this.runRequest<Category[]>(catStore.getAll());
    const idsToDelete = new Set<string>([categoryId]);

    let changed = true;
    while (changed) {
      changed = false;
      for (const cat of allCats) {
        if (cat.parentId && idsToDelete.has(cat.parentId) && !idsToDelete.has(cat.id)) {
          idsToDelete.add(cat.id);
          changed = true;
        }
      }
    }

    for (const id of idsToDelete) {
      catStore.delete(id);
    }

    const allItems = await this.runRequest<Item[]>(itemStore.getAll());
    const now = Date.now();
    for (const raw of allItems) {
      const item = normalizeItem(raw);
      if (idsToDelete.has(item.categoryId)) {
        itemStore.put({ ...item, categoryId: '', updatedAt: now });
      }
    }

    // Remove tier rows scoped to deleted categories (items themselves stay intact)
    const allTopRows = await this.runRequest<TopTierRow[]>(topRowsStore.getAll());
    for (const row of allTopRows) {
      if (row.categoryId && idsToDelete.has(row.categoryId)) {
        topRowsStore.delete(row.id);
      }
    }

    await this.awaitTransaction(tx);
  }

  async getTags(personId: string): Promise<Tag[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.TAGS, 'readonly');
    const list = await this.runRequest<Tag[]>(
      tx.objectStore(STORES.TAGS).index('by_person').getAll(personId)
    );
    return list.sort((a, b) => a.createdAt - b.createdAt);
  }

  async getAllTags(): Promise<Tag[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.TAGS, 'readonly');
    const list = await this.runRequest<Tag[]>(tx.objectStore(STORES.TAGS).getAll());
    return list.sort((a, b) => a.createdAt - b.createdAt);
  }

  async saveTag(tag: Tag): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.TAGS, 'readwrite');
    tx.objectStore(STORES.TAGS).put(tag);
    await this.awaitTransaction(tx);
  }

  async deleteTag(tagId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(
      [STORES.TAGS, STORES.ITEMS, STORES.CALENDAR_EVENTS],
      'readwrite'
    );
    tx.objectStore(STORES.TAGS).delete(tagId);

    const itemStore = tx.objectStore(STORES.ITEMS);
    const allItems = await this.runRequest<Item[]>(itemStore.getAll());
    const now = Date.now();
    for (const raw of allItems) {
      const item = normalizeItem(raw);
      if (item.tagIds.includes(tagId)) {
        itemStore.put({
          ...item,
          tagIds: item.tagIds.filter((id) => id !== tagId),
          updatedAt: now,
        });
      }
    }

    const eventsStore = tx.objectStore(STORES.CALENDAR_EVENTS);
    const allEvents = await this.runRequest<CalendarEvent[]>(eventsStore.getAll());
    for (const raw of allEvents) {
      const ev = normalizeCalendarEvent(raw);
      if (ev.tagIds.includes(tagId)) {
        eventsStore.put({
          ...ev,
          tagIds: ev.tagIds.filter((id) => id !== tagId),
          updatedAt: now,
        });
      }
    }

    await this.awaitTransaction(tx);
  }

  async getItems(personId: string): Promise<Item[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.ITEMS, 'readonly');
    const list = await this.runRequest<Item[]>(
      tx.objectStore(STORES.ITEMS).index('by_person').getAll(personId)
    );
    return list.map(normalizeItem).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async getAllItems(): Promise<Item[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.ITEMS, 'readonly');
    const list = await this.runRequest<Item[]>(tx.objectStore(STORES.ITEMS).getAll());
    return list.map(normalizeItem).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async saveItem(item: Item): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.ITEMS, 'readwrite');
    tx.objectStore(STORES.ITEMS).put(normalizeItem(item));
    await this.awaitTransaction(tx);
  }

  async deleteItem(itemId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(
      [STORES.ITEMS, STORES.TOP_ROWS, STORES.CALENDAR_EVENTS],
      'readwrite'
    );
    tx.objectStore(STORES.ITEMS).delete(itemId);

    // Strip deleted item from any tier rows
    const topRowsStore = tx.objectStore(STORES.TOP_ROWS);
    const allRows = await this.runRequest<TopTierRow[]>(topRowsStore.getAll());
    const now = Date.now();
    for (const row of allRows) {
      if (row.itemIds.includes(itemId)) {
        topRowsStore.put({
          ...row,
          itemIds: row.itemIds.filter((id) => id !== itemId),
          updatedAt: now,
        });
      }
    }

    // Strip deleted item from any calendar events
    const eventsStore = tx.objectStore(STORES.CALENDAR_EVENTS);
    const allEvents = await this.runRequest<CalendarEvent[]>(eventsStore.getAll());
    for (const raw of allEvents) {
      const ev = normalizeCalendarEvent(raw);
      if (ev.linkedItemIds.includes(itemId)) {
        eventsStore.put({
          ...ev,
          linkedItemIds: ev.linkedItemIds.filter((id) => id !== itemId),
          updatedAt: now,
        });
      }
    }

    await this.awaitTransaction(tx);
  }

  async getTopRows(personId: string): Promise<TopTierRow[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.TOP_ROWS, 'readonly');
    const list = await this.runRequest<TopTierRow[]>(
      tx.objectStore(STORES.TOP_ROWS).index('by_person').getAll(personId)
    );
    return list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async getAllTopRows(): Promise<TopTierRow[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.TOP_ROWS, 'readonly');
    const list = await this.runRequest<TopTierRow[]>(tx.objectStore(STORES.TOP_ROWS).getAll());
    return list.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  }

  async saveTopRow(row: TopTierRow): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.TOP_ROWS, 'readwrite');
    tx.objectStore(STORES.TOP_ROWS).put(row);
    await this.awaitTransaction(tx);
  }

  async saveTopRowsBulk(rows: TopTierRow[]): Promise<void> {
    if (rows.length === 0) return;
    const db = await this.getDb();
    const tx = db.transaction(STORES.TOP_ROWS, 'readwrite');
    const store = tx.objectStore(STORES.TOP_ROWS);
    for (const row of rows) {
      store.put(row);
    }
    await this.awaitTransaction(tx);
  }

  async deleteTopRow(rowId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.TOP_ROWS, 'readwrite');
    tx.objectStore(STORES.TOP_ROWS).delete(rowId);
    await this.awaitTransaction(tx);
  }

  async getCalendarEvents(personId: string): Promise<CalendarEvent[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.CALENDAR_EVENTS, 'readonly');
    const list = await this.runRequest<CalendarEvent[]>(
      tx.objectStore(STORES.CALENDAR_EVENTS).index('by_person').getAll(personId)
    );
    return list
      .map(normalizeCalendarEvent)
      .sort((a, b) => a.date.localeCompare(b.date) || b.importance - a.importance);
  }

  async getAllCalendarEvents(): Promise<CalendarEvent[]> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.CALENDAR_EVENTS, 'readonly');
    const list = await this.runRequest<CalendarEvent[]>(
      tx.objectStore(STORES.CALENDAR_EVENTS).getAll()
    );
    return list
      .map(normalizeCalendarEvent)
      .sort((a, b) => a.date.localeCompare(b.date) || b.importance - a.importance);
  }

  async saveCalendarEvent(event: CalendarEvent): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.CALENDAR_EVENTS, 'readwrite');
    tx.objectStore(STORES.CALENDAR_EVENTS).put(normalizeCalendarEvent(event));
    await this.awaitTransaction(tx);
  }

  async deleteCalendarEvent(eventId: string): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.CALENDAR_EVENTS, 'readwrite');
    tx.objectStore(STORES.CALENDAR_EVENTS).delete(eventId);
    await this.awaitTransaction(tx);
  }

  async getSettings(): Promise<AppSettings> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.SETTINGS, 'readonly');
    const record = await this.runRequest<SettingsRecord | undefined>(
      tx.objectStore(STORES.SETTINGS).get(SETTINGS_KEY)
    );
    if (!record) return { ...DEFAULT_SETTINGS };
    const merged: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...record.value,
      themeMode: record.value?.themeMode === 'light' ? 'light' : 'dark',
      language: record.value?.language === 'en' ? 'en' : 'uk',
      accentColor:
        typeof record.value?.accentColor === 'string' && record.value.accentColor.trim()
          ? record.value.accentColor.trim()
          : DEFAULT_SETTINGS.accentColor,
      savedAccentPresets: Array.isArray(record.value?.savedAccentPresets)
        ? record.value.savedAccentPresets.filter(
            (p) => p && typeof p.id === 'string' && typeof p.color === 'string'
          )
        : [],
    };
    return merged;
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(STORES.SETTINGS, 'readwrite');
    const record: SettingsRecord = { key: SETTINGS_KEY, value: settings };
    tx.objectStore(STORES.SETTINGS).put(record);
    await this.awaitTransaction(tx);
  }

  async exportSnapshot(): Promise<KeepsakeDatabaseSnapshot> {
    const [people, categories, tags, items, topRows, calendarEvents, settings] =
      await Promise.all([
        this.getPeople(),
        this.getAllCategories(),
        this.getAllTags(),
        this.getAllItems(),
        this.getAllTopRows(),
        this.getAllCalendarEvents(),
        this.getSettings(),
      ]);

    return {
      version: DB_VERSION,
      exportedAt: Date.now(),
      people,
      categories,
      tags,
      items,
      topRows,
      calendarEvents,
      settings,
    };
  }

  async importSnapshot(snapshot: KeepsakeDatabaseSnapshot): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(
      [
        STORES.PEOPLE,
        STORES.CATEGORIES,
        STORES.TAGS,
        STORES.ITEMS,
        STORES.TOP_ROWS,
        STORES.CALENDAR_EVENTS,
        STORES.SETTINGS,
      ],
      'readwrite'
    );

    const peopleStore = tx.objectStore(STORES.PEOPLE);
    const catStore = tx.objectStore(STORES.CATEGORIES);
    const tagStore = tx.objectStore(STORES.TAGS);
    const itemStore = tx.objectStore(STORES.ITEMS);
    const topRowsStore = tx.objectStore(STORES.TOP_ROWS);
    const eventsStore = tx.objectStore(STORES.CALENDAR_EVENTS);
    const settingsStore = tx.objectStore(STORES.SETTINGS);

    peopleStore.clear();
    catStore.clear();
    tagStore.clear();
    itemStore.clear();
    topRowsStore.clear();
    eventsStore.clear();

    for (const person of snapshot.people) {
      peopleStore.put(person);
    }
    for (const category of snapshot.categories) {
      catStore.put(category);
    }
    for (const tag of snapshot.tags ?? []) {
      tagStore.put(tag);
    }
    for (const item of snapshot.items) {
      itemStore.put(normalizeItem(item));
    }
    for (const row of snapshot.topRows ?? []) {
      topRowsStore.put(row);
    }
    for (const ev of snapshot.calendarEvents ?? []) {
      eventsStore.put(normalizeCalendarEvent(ev));
    }
    settingsStore.put({
      key: SETTINGS_KEY,
      value: { ...DEFAULT_SETTINGS, ...snapshot.settings, seeded: true },
    });

    await this.awaitTransaction(tx);
  }

  async clearAll(): Promise<void> {
    const db = await this.getDb();
    const tx = db.transaction(
      [
        STORES.PEOPLE,
        STORES.CATEGORIES,
        STORES.TAGS,
        STORES.ITEMS,
        STORES.TOP_ROWS,
        STORES.CALENDAR_EVENTS,
        STORES.SETTINGS,
      ],
      'readwrite'
    );
    tx.objectStore(STORES.PEOPLE).clear();
    tx.objectStore(STORES.CATEGORIES).clear();
    tx.objectStore(STORES.TAGS).clear();
    tx.objectStore(STORES.ITEMS).clear();
    tx.objectStore(STORES.TOP_ROWS).clear();
    tx.objectStore(STORES.CALENDAR_EVENTS).clear();
    tx.objectStore(STORES.SETTINGS).clear();
    await this.awaitTransaction(tx);
  }
}
