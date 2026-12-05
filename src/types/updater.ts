import type {
  AppSettings,
  CalendarEvent,
  Category,
  Item,
  KeepsakeDatabaseSnapshot,
  Person,
  Tag,
  TopTierRow,
} from './models';

export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'not-available'
  | 'error'
  | 'unsupported';

export interface UpdaterState {
  status: UpdaterStatus;
  currentVersion: string;
  availableVersion?: string;
  progressPercent?: number;
  releaseNotes?: string;
  errorMessage?: string;
  checkedAt?: number;
  /** True when running the web-sandbox fallback instead of Electron IPC */
  isWebFallback?: boolean;
}

export type UpdaterListener = (state: UpdaterState) => void;

export interface UpdaterAdapter {
  getState(): UpdaterState;
  checkForUpdates(): Promise<UpdaterState>;
  downloadUpdate(): Promise<UpdaterState>;
  installUpdate(): Promise<void>;
  subscribe(cb: UpdaterListener): () => void;
}

export interface KeepsakeDesktopUpdaterBridge {
  getState?: () => Promise<UpdaterState> | UpdaterState;
  checkForUpdates: () => Promise<UpdaterState | void>;
  downloadUpdate: () => Promise<UpdaterState | void>;
  installUpdate: () => Promise<void> | void;
  onStatusChange?: (cb: UpdaterListener) => (() => void) | void;
}

export interface KeepsakeDesktopStorageBridge {
  init: () => Promise<void>;
  getPeople: () => Promise<Person[]>;
  savePerson: (person: Person) => Promise<void>;
  deletePerson: (personId: string) => Promise<void>;
  getCategories: (personId: string) => Promise<Category[]>;
  getAllCategories: () => Promise<Category[]>;
  saveCategory: (category: Category) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  getTags: (personId: string) => Promise<Tag[]>;
  getAllTags: () => Promise<Tag[]>;
  saveTag: (tag: Tag) => Promise<void>;
  deleteTag: (tagId: string) => Promise<void>;
  getItems: (personId: string) => Promise<Item[]>;
  getAllItems: () => Promise<Item[]>;
  saveItem: (item: Item) => Promise<void>;
  deleteItem: (itemId: string) => Promise<void>;
  getTopRows: (personId: string) => Promise<TopTierRow[]>;
  getAllTopRows: () => Promise<TopTierRow[]>;
  saveTopRow: (row: TopTierRow) => Promise<void>;
  saveTopRowsBulk: (rows: TopTierRow[]) => Promise<void>;
  deleteTopRow: (rowId: string) => Promise<void>;
  getCalendarEvents: (personId: string) => Promise<CalendarEvent[]>;
  getAllCalendarEvents: () => Promise<CalendarEvent[]>;
  saveCalendarEvent: (event: CalendarEvent) => Promise<void>;
  deleteCalendarEvent: (eventId: string) => Promise<void>;
  getSettings: () => Promise<AppSettings>;
  saveSettings: (settings: AppSettings) => Promise<void>;
  exportSnapshot: () => Promise<KeepsakeDatabaseSnapshot>;
  importSnapshot: (snapshot: KeepsakeDatabaseSnapshot) => Promise<void>;
  clearAll: () => Promise<void>;
}

export interface KeepsakeDesktopBridge {
  updater?: KeepsakeDesktopUpdaterBridge;
  storage?: KeepsakeDesktopStorageBridge;
  windowControls?: {
    minimize: () => void;
    maximize: () => void;
    close: () => void;
  };
}

declare global {
  interface Window {
    keepsakeDesktop?: KeepsakeDesktopBridge;
  }
}
