import type {
  AppSettings,
  CalendarEvent,
  Category,
  Item,
  KeepsakeDatabaseSnapshot,
  Person,
  StorageMode,
  Tag,
  TopTierRow,
} from '../types/models';

/**
 * StorageAdapter decouples all Keepsake UI and hooks from the underlying
 * persistence layer. Swap IndexedDBAdapter for FileSystemAdapter or a future
 * native Electron FS IPC adapter without touching components or hooks.
 */
export interface StorageAdapter {
  readonly id: StorageMode;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;

  init(): Promise<void>;

  // People
  getPeople(): Promise<Person[]>;
  savePerson(person: Person): Promise<void>;
  deletePerson(personId: string): Promise<void>;

  // Categories
  getCategories(personId: string): Promise<Category[]>;
  getAllCategories(): Promise<Category[]>;
  saveCategory(category: Category): Promise<void>;
  deleteCategory(categoryId: string): Promise<void>;

  // Tags
  getTags(personId: string): Promise<Tag[]>;
  getAllTags(): Promise<Tag[]>;
  saveTag(tag: Tag): Promise<void>;
  deleteTag(tagId: string): Promise<void>;

  // Items
  getItems(personId: string): Promise<Item[]>;
  getAllItems(): Promise<Item[]>;
  saveItem(item: Item): Promise<void>;
  deleteItem(itemId: string): Promise<void>;

  // Top Tier Rows
  getTopRows(personId: string): Promise<TopTierRow[]>;
  getAllTopRows(): Promise<TopTierRow[]>;
  saveTopRow(row: TopTierRow): Promise<void>;
  saveTopRowsBulk(rows: TopTierRow[]): Promise<void>;
  deleteTopRow(rowId: string): Promise<void>;

  // Calendar Events
  getCalendarEvents(personId: string): Promise<CalendarEvent[]>;
  getAllCalendarEvents(): Promise<CalendarEvent[]>;
  saveCalendarEvent(event: CalendarEvent): Promise<void>;
  deleteCalendarEvent(eventId: string): Promise<void>;

  // Settings
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;

  // Backup & Maintenance
  exportSnapshot(): Promise<KeepsakeDatabaseSnapshot>;
  importSnapshot(snapshot: KeepsakeDatabaseSnapshot): Promise<void>;
  clearAll(): Promise<void>;
}
