import type { StorageAdapter } from './StorageAdapter';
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

export class NativeFsAdapter implements StorageAdapter {
  readonly id: StorageMode = 'filesystem';
  readonly label = 'Локальна папка (D:\\KeepsakeData)';
  readonly shortLabel = 'D:\\KeepsakeData';
  readonly description =
    'Відкритий локальний файл D:\\KeepsakeData\\db.json для нативної роботи та швидкого доступу.';

  private get bridge() {
    const storage = window.keepsakeDesktop?.storage;
    if (!storage) {
      throw new Error('Keepsake Desktop storage bridge is not available.');
    }
    return storage;
  }

  async init(): Promise<void> {
    await this.bridge.init();
  }

  getPeople(): Promise<Person[]> {
    return this.bridge.getPeople();
  }
  savePerson(person: Person): Promise<void> {
    return this.bridge.savePerson(person);
  }
  deletePerson(personId: string): Promise<void> {
    return this.bridge.deletePerson(personId);
  }

  getCategories(personId: string): Promise<Category[]> {
    return this.bridge.getCategories(personId);
  }
  getAllCategories(): Promise<Category[]> {
    return this.bridge.getAllCategories();
  }
  saveCategory(category: Category): Promise<void> {
    return this.bridge.saveCategory(category);
  }
  deleteCategory(categoryId: string): Promise<void> {
    return this.bridge.deleteCategory(categoryId);
  }

  getTags(personId: string): Promise<Tag[]> {
    return this.bridge.getTags(personId);
  }
  getAllTags(): Promise<Tag[]> {
    return this.bridge.getAllTags();
  }
  saveTag(tag: Tag): Promise<void> {
    return this.bridge.saveTag(tag);
  }
  deleteTag(tagId: string): Promise<void> {
    return this.bridge.deleteTag(tagId);
  }

  getItems(personId: string): Promise<Item[]> {
    return this.bridge.getItems(personId);
  }
  getAllItems(): Promise<Item[]> {
    return this.bridge.getAllItems();
  }
  saveItem(item: Item): Promise<void> {
    return this.bridge.saveItem(item);
  }
  deleteItem(itemId: string): Promise<void> {
    return this.bridge.deleteItem(itemId);
  }

  getTopRows(personId: string): Promise<TopTierRow[]> {
    return this.bridge.getTopRows(personId);
  }
  getAllTopRows(): Promise<TopTierRow[]> {
    return this.bridge.getAllTopRows();
  }
  saveTopRow(row: TopTierRow): Promise<void> {
    return this.bridge.saveTopRow(row);
  }
  saveTopRowsBulk(rows: TopTierRow[]): Promise<void> {
    return this.bridge.saveTopRowsBulk(rows);
  }
  deleteTopRow(rowId: string): Promise<void> {
    return this.bridge.deleteTopRow(rowId);
  }

  getCalendarEvents(personId: string): Promise<CalendarEvent[]> {
    return this.bridge.getCalendarEvents(personId);
  }
  getAllCalendarEvents(): Promise<CalendarEvent[]> {
    return this.bridge.getAllCalendarEvents();
  }
  saveCalendarEvent(event: CalendarEvent): Promise<void> {
    return this.bridge.saveCalendarEvent(event);
  }
  deleteCalendarEvent(eventId: string): Promise<void> {
    return this.bridge.deleteCalendarEvent(eventId);
  }

  getSettings(): Promise<AppSettings> {
    return this.bridge.getSettings();
  }
  saveSettings(settings: AppSettings): Promise<void> {
    return this.bridge.saveSettings(settings);
  }

  exportSnapshot(): Promise<KeepsakeDatabaseSnapshot> {
    return this.bridge.exportSnapshot();
  }
  importSnapshot(snapshot: KeepsakeDatabaseSnapshot): Promise<void> {
    return this.bridge.importSnapshot(snapshot);
  }
  clearAll(): Promise<void> {
    return this.bridge.clearAll();
  }
}
