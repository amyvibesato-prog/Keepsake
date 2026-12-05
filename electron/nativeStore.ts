import fs from 'fs';
import path from 'path';
import type {
  AppSettings,
  CalendarEvent,
  Category,
  Item,
  KeepsakeDatabaseSnapshot,
  Person,
  Tag,
  TopTierRow,
} from '../src/types/models';
import { DEFAULT_SETTINGS } from '../src/types/models';

export class NativeKeepsakeStore {
  private readonly dbPath: string;
  private data: KeepsakeDatabaseSnapshot;

  constructor(dataDir: string) {
    fs.mkdirSync(dataDir, { recursive: true });
    this.dbPath = path.join(dataDir, 'db.json');
    this.data = this.loadFromDisk();
  }

  getDataDir(): string {
    return path.dirname(this.dbPath);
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

  private loadFromDisk(): KeepsakeDatabaseSnapshot {
    try {
      if (!fs.existsSync(this.dbPath)) {
        const empty = this.createEmptySnapshot();
        this.persist(empty);
        return empty;
      }
      const raw = JSON.parse(fs.readFileSync(this.dbPath, 'utf-8')) as Partial<KeepsakeDatabaseSnapshot>;
      return {
        version: typeof raw.version === 'number' ? raw.version : 4,
        exportedAt: typeof raw.exportedAt === 'number' ? raw.exportedAt : Date.now(),
        people: Array.isArray(raw.people) ? raw.people : [],
        categories: Array.isArray(raw.categories) ? raw.categories : [],
        tags: Array.isArray(raw.tags) ? raw.tags : [],
        items: Array.isArray(raw.items) ? raw.items : [],
        topRows: Array.isArray(raw.topRows) ? raw.topRows : [],
        calendarEvents: Array.isArray(raw.calendarEvents) ? raw.calendarEvents : [],
        settings: {
          ...DEFAULT_SETTINGS,
          ...(raw.settings ?? {}),
          activeStorage: 'filesystem',
        },
      };
    } catch {
      return this.createEmptySnapshot();
    }
  }

  private persist(snapshot: KeepsakeDatabaseSnapshot = this.data): void {
    snapshot.exportedAt = Date.now();
    const tmpPath = `${this.dbPath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.dbPath);
  }

  // People
  getPeople(): Person[] {
    return [...this.data.people];
  }

  savePerson(person: Person): void {
    const idx = this.data.people.findIndex((p) => p.id === person.id);
    if (idx >= 0) this.data.people[idx] = person;
    else this.data.people.push(person);
    this.persist();
  }

  deletePerson(personId: string): void {
    this.data.people = this.data.people.filter((p) => p.id !== personId);
    this.data.categories = this.data.categories.filter((c) => c.personId !== personId);
    this.data.tags = this.data.tags.filter((t) => t.personId !== personId);
    this.data.items = this.data.items.filter((i) => i.personId !== personId);
    this.data.topRows = this.data.topRows.filter((r) => r.personId !== personId);
    this.data.calendarEvents = this.data.calendarEvents.filter((e) => e.personId !== personId);
    this.persist();
  }

  // Categories
  getCategories(personId: string): Category[] {
    return this.data.categories.filter((c) => c.personId === personId);
  }

  getAllCategories(): Category[] {
    return [...this.data.categories];
  }

  saveCategory(category: Category): void {
    const idx = this.data.categories.findIndex((c) => c.id === category.id);
    if (idx >= 0) this.data.categories[idx] = category;
    else this.data.categories.push(category);
    this.persist();
  }

  deleteCategory(categoryId: string): void {
    const toRemove = new Set<string>([categoryId]);
    for (const c of this.data.categories) {
      if (c.parentId === categoryId) toRemove.add(c.id);
    }
    this.data.categories = this.data.categories.filter((c) => !toRemove.has(c.id));
    this.data.items = this.data.items.map((item) =>
      toRemove.has(item.categoryId) ? { ...item, categoryId: '' } : item
    );
    this.data.topRows = this.data.topRows.filter(
      (row) => !row.categoryId || !toRemove.has(row.categoryId)
    );
    this.persist();
  }

  // Tags
  getTags(personId: string): Tag[] {
    return this.data.tags.filter((t) => t.personId === personId);
  }

  getAllTags(): Tag[] {
    return [...this.data.tags];
  }

  saveTag(tag: Tag): void {
    const idx = this.data.tags.findIndex((t) => t.id === tag.id);
    if (idx >= 0) this.data.tags[idx] = tag;
    else this.data.tags.push(tag);
    this.persist();
  }

  deleteTag(tagId: string): void {
    this.data.tags = this.data.tags.filter((t) => t.id !== tagId);
    this.data.items = this.data.items.map((item) => ({
      ...item,
      tagIds: (item.tagIds ?? []).filter((id) => id !== tagId),
    }));
    this.data.calendarEvents = this.data.calendarEvents.map((ev) => ({
      ...ev,
      tagIds: (ev.tagIds ?? []).filter((id) => id !== tagId),
    }));
    this.persist();
  }

  // Items
  getItems(personId: string): Item[] {
    return this.data.items.filter((i) => i.personId === personId);
  }

  getAllItems(): Item[] {
    return [...this.data.items];
  }

  saveItem(item: Item): void {
    const idx = this.data.items.findIndex((i) => i.id === item.id);
    if (idx >= 0) this.data.items[idx] = item;
    else this.data.items.push(item);
    this.persist();
  }

  deleteItem(itemId: string): void {
    this.data.items = this.data.items.filter((i) => i.id !== itemId);
    this.data.topRows = this.data.topRows.map((row) => ({
      ...row,
      itemIds: (row.itemIds ?? []).filter((id) => id !== itemId),
    }));
    this.data.calendarEvents = this.data.calendarEvents.map((ev) => ({
      ...ev,
      linkedItemIds: (ev.linkedItemIds ?? []).filter((id) => id !== itemId),
    }));
    this.persist();
  }

  // Top Tier Rows
  getTopRows(personId: string): TopTierRow[] {
    return this.data.topRows.filter((r) => r.personId === personId);
  }

  getAllTopRows(): TopTierRow[] {
    return [...this.data.topRows];
  }

  saveTopRow(row: TopTierRow): void {
    const idx = this.data.topRows.findIndex((r) => r.id === row.id);
    if (idx >= 0) this.data.topRows[idx] = row;
    else this.data.topRows.push(row);
    this.persist();
  }

  saveTopRowsBulk(rows: TopTierRow[]): void {
    for (const row of rows) {
      const idx = this.data.topRows.findIndex((r) => r.id === row.id);
      if (idx >= 0) this.data.topRows[idx] = row;
      else this.data.topRows.push(row);
    }
    this.persist();
  }

  deleteTopRow(rowId: string): void {
    this.data.topRows = this.data.topRows.filter((r) => r.id !== rowId);
    this.persist();
  }

  // Calendar Events
  getCalendarEvents(personId: string): CalendarEvent[] {
    return this.data.calendarEvents.filter((e) => e.personId === personId);
  }

  getAllCalendarEvents(): CalendarEvent[] {
    return [...this.data.calendarEvents];
  }

  saveCalendarEvent(event: CalendarEvent): void {
    const idx = this.data.calendarEvents.findIndex((e) => e.id === event.id);
    if (idx >= 0) this.data.calendarEvents[idx] = event;
    else this.data.calendarEvents.push(event);
    this.persist();
  }

  deleteCalendarEvent(eventId: string): void {
    this.data.calendarEvents = this.data.calendarEvents.filter((e) => e.id !== eventId);
    this.persist();
  }

  // Settings
  getSettings(): AppSettings {
    return { ...DEFAULT_SETTINGS, ...this.data.settings, activeStorage: 'filesystem' };
  }

  saveSettings(settings: AppSettings): void {
    this.data.settings = { ...settings, activeStorage: 'filesystem' };
    this.persist();
  }

  // Backup & Maintenance
  exportSnapshot(): KeepsakeDatabaseSnapshot {
    return JSON.parse(JSON.stringify(this.data)) as KeepsakeDatabaseSnapshot;
  }

  importSnapshot(snapshot: KeepsakeDatabaseSnapshot): void {
    this.data = {
      ...this.createEmptySnapshot(),
      ...snapshot,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(snapshot.settings ?? {}),
        activeStorage: 'filesystem',
      },
    };
    this.persist();
  }

  clearAll(): void {
    this.data = this.createEmptySnapshot();
    this.persist();
  }
}
