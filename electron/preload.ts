import { contextBridge, ipcRenderer } from 'electron';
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
import type {
  KeepsakeDesktopBridge,
  KeepsakeDesktopStorageBridge,
  KeepsakeDesktopUpdaterBridge,
  UpdaterState,
} from '../src/types/updater';

const storage: KeepsakeDesktopStorageBridge = {
  init: () => ipcRenderer.invoke('storage:init'),
  getPeople: () => ipcRenderer.invoke('storage:getPeople'),
  savePerson: (person: Person) => ipcRenderer.invoke('storage:savePerson', person),
  deletePerson: (personId: string) => ipcRenderer.invoke('storage:deletePerson', personId),
  getCategories: (personId: string) => ipcRenderer.invoke('storage:getCategories', personId),
  getAllCategories: () => ipcRenderer.invoke('storage:getAllCategories'),
  saveCategory: (category: Category) => ipcRenderer.invoke('storage:saveCategory', category),
  deleteCategory: (categoryId: string) => ipcRenderer.invoke('storage:deleteCategory', categoryId),
  getTags: (personId: string) => ipcRenderer.invoke('storage:getTags', personId),
  getAllTags: () => ipcRenderer.invoke('storage:getAllTags'),
  saveTag: (tag: Tag) => ipcRenderer.invoke('storage:saveTag', tag),
  deleteTag: (tagId: string) => ipcRenderer.invoke('storage:deleteTag', tagId),
  getItems: (personId: string) => ipcRenderer.invoke('storage:getItems', personId),
  getAllItems: () => ipcRenderer.invoke('storage:getAllItems'),
  saveItem: (item: Item) => ipcRenderer.invoke('storage:saveItem', item),
  deleteItem: (itemId: string) => ipcRenderer.invoke('storage:deleteItem', itemId),
  getTopRows: (personId: string) => ipcRenderer.invoke('storage:getTopRows', personId),
  getAllTopRows: () => ipcRenderer.invoke('storage:getAllTopRows'),
  saveTopRow: (row: TopTierRow) => ipcRenderer.invoke('storage:saveTopRow', row),
  saveTopRowsBulk: (rows: TopTierRow[]) => ipcRenderer.invoke('storage:saveTopRowsBulk', rows),
  deleteTopRow: (rowId: string) => ipcRenderer.invoke('storage:deleteTopRow', rowId),
  getCalendarEvents: (personId: string) => ipcRenderer.invoke('storage:getCalendarEvents', personId),
  getAllCalendarEvents: () => ipcRenderer.invoke('storage:getAllCalendarEvents'),
  saveCalendarEvent: (event: CalendarEvent) => ipcRenderer.invoke('storage:saveCalendarEvent', event),
  deleteCalendarEvent: (eventId: string) => ipcRenderer.invoke('storage:deleteCalendarEvent', eventId),
  getSettings: () => ipcRenderer.invoke('storage:getSettings'),
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke('storage:saveSettings', settings),
  exportSnapshot: () => ipcRenderer.invoke('storage:exportSnapshot'),
  importSnapshot: (snapshot: KeepsakeDatabaseSnapshot) =>
    ipcRenderer.invoke('storage:importSnapshot', snapshot),
  clearAll: () => ipcRenderer.invoke('storage:clearAll'),
};

const updater: KeepsakeDesktopUpdaterBridge = {
  getState: () => ipcRenderer.invoke('updater:getState'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onStatusChange: (cb: (state: UpdaterState) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, state: UpdaterState) => cb(state);
    ipcRenderer.on('updater:stateChanged', listener);
    return () => ipcRenderer.removeListener('updater:stateChanged', listener);
  },
};

const windowControls = {
  minimize: () => {
    void ipcRenderer.invoke('window:minimize');
  },
  maximize: () => {
    void ipcRenderer.invoke('window:maximize');
  },
  close: () => {
    void ipcRenderer.invoke('window:close');
  },
};

const bridge: KeepsakeDesktopBridge = {
  storage,
  updater,
  windowControls,
};

contextBridge.exposeInMainWorld('keepsakeDesktop', bridge);
