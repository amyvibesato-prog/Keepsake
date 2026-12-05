import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  protocol,
  shell,
  Tray,
} from 'electron';
import { autoUpdater } from 'electron-updater';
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
import type { UpdaterState } from '../src/types/updater';
import { NativeKeepsakeStore } from './nativeStore';
import { loadWindowState, saveWindowState } from './windowState';

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'keepsake',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
    },
  },
]);

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
};

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let store: NativeKeepsakeStore;

let updaterState: UpdaterState = {
  status: 'idle',
  currentVersion: app.getVersion(),
  isWebFallback: false,
};

function getAppRootDir(): string {
  return path.resolve(__dirname, '..');
}

function getIconPath(ext: 'ico' | 'png' = 'ico'): string {
  return path.join(getAppRootDir(), 'build', `icon.${ext}`);
}

function resolveDataDir(): string {
  const driveD = 'D:\\';
  if (fs.existsSync(driveD)) {
    return 'D:\\KeepsakeData';
  }
  return path.join(app.getPath('userData'), 'KeepsakeData');
}

function setUpdaterState(patch: Partial<UpdaterState>): void {
  updaterState = {
    ...updaterState,
    ...patch,
    currentVersion: app.getVersion(),
    isWebFallback: false,
  };
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:stateChanged', updaterState);
  }
}

function setupProtocol(): void {
  const distDir = path.join(getAppRootDir(), 'dist');
  protocol.handle('keepsake', (request) => {
    const url = new URL(request.url);
    let relPath = decodeURIComponent(url.pathname);
    if (!relPath || relPath === '/') relPath = '/index.html';
    const filePath = path.join(distDir, relPath);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(distDir)) || !fs.existsSync(resolved)) {
      const indexHtml = path.join(distDir, 'index.html');
      return new Response(fs.readFileSync(indexHtml), {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }
    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? 'application/octet-stream';
    return new Response(fs.readFileSync(resolved), {
      headers: { 'Content-Type': contentType },
    });
  });
}

function setupTray(): void {
  const iconFile = getIconPath('png');
  if (!fs.existsSync(iconFile)) return;
  const trayIcon = nativeImage.createFromPath(iconFile).resize({ width: 16, height: 16 });
  tray = new Tray(trayIcon);
  tray.setToolTip('Keepsake');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Відкрити Keepsake',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
        } else {
          createMainWindow();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Вийти',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else {
      createMainWindow();
    }
  });
}

function createMainWindow(): BrowserWindow {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    return mainWindow;
  }

  const userDataDir = app.getPath('userData');
  const winState = loadWindowState(userDataDir);
  const iconFile = getIconPath('ico');

  const win = new BrowserWindow({
    x: winState.x,
    y: winState.y,
    width: winState.width,
    height: winState.height,
    minWidth: 940,
    minHeight: 620,
    frame: false,
    backgroundColor: '#09090B',
    icon: fs.existsSync(iconFile) ? iconFile : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow = win;

  win.once('ready-to-show', () => {
    if (winState.isMaximized) {
      win.maximize();
    }
    win.show();
  });

  const persistBounds = () => {
    if (win.isDestroyed()) return;
    const isMaximized = win.isMaximized();
    const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
    saveWindowState(userDataDir, {
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      isMaximized,
    });
  };

  win.on('resize', persistBounds);
  win.on('move', persistBounds);
  win.on('close', (event) => {
    persistBounds();
    if (!isQuitting && tray) {
      event.preventDefault();
      win.hide();
    }
  });
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void win.loadURL(devUrl);
  } else {
    void win.loadURL('keepsake://app/index.html');
  }

  return win;
}

function registerIpcHandlers(): void {
  // Window controls
  ipcMain.handle('window:minimize', () => mainWindow?.minimize());
  ipcMain.handle('window:maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  });
  ipcMain.handle('window:close', () => {
    mainWindow?.close();
  });

  // Storage IPC (D:\KeepsakeData\db.json)
  ipcMain.handle('storage:init', () => undefined);
  ipcMain.handle('storage:getPeople', () => store.getPeople());
  ipcMain.handle('storage:savePerson', (_e, person: Person) => store.savePerson(person));
  ipcMain.handle('storage:deletePerson', (_e, personId: string) => store.deletePerson(personId));
  ipcMain.handle('storage:getCategories', (_e, personId: string) => store.getCategories(personId));
  ipcMain.handle('storage:getAllCategories', () => store.getAllCategories());
  ipcMain.handle('storage:saveCategory', (_e, category: Category) => store.saveCategory(category));
  ipcMain.handle('storage:deleteCategory', (_e, categoryId: string) =>
    store.deleteCategory(categoryId)
  );
  ipcMain.handle('storage:getTags', (_e, personId: string) => store.getTags(personId));
  ipcMain.handle('storage:getAllTags', () => store.getAllTags());
  ipcMain.handle('storage:saveTag', (_e, tag: Tag) => store.saveTag(tag));
  ipcMain.handle('storage:deleteTag', (_e, tagId: string) => store.deleteTag(tagId));
  ipcMain.handle('storage:getItems', (_e, personId: string) => store.getItems(personId));
  ipcMain.handle('storage:getAllItems', () => store.getAllItems());
  ipcMain.handle('storage:saveItem', (_e, item: Item) => store.saveItem(item));
  ipcMain.handle('storage:deleteItem', (_e, itemId: string) => store.deleteItem(itemId));
  ipcMain.handle('storage:getTopRows', (_e, personId: string) => store.getTopRows(personId));
  ipcMain.handle('storage:getAllTopRows', () => store.getAllTopRows());
  ipcMain.handle('storage:saveTopRow', (_e, row: TopTierRow) => store.saveTopRow(row));
  ipcMain.handle('storage:saveTopRowsBulk', (_e, rows: TopTierRow[]) =>
    store.saveTopRowsBulk(rows)
  );
  ipcMain.handle('storage:deleteTopRow', (_e, rowId: string) => store.deleteTopRow(rowId));
  ipcMain.handle('storage:getCalendarEvents', (_e, personId: string) =>
    store.getCalendarEvents(personId)
  );
  ipcMain.handle('storage:getAllCalendarEvents', () => store.getAllCalendarEvents());
  ipcMain.handle('storage:saveCalendarEvent', (_e, ev: CalendarEvent) =>
    store.saveCalendarEvent(ev)
  );
  ipcMain.handle('storage:deleteCalendarEvent', (_e, eventId: string) =>
    store.deleteCalendarEvent(eventId)
  );
  ipcMain.handle('storage:getSettings', () => store.getSettings());
  ipcMain.handle('storage:saveSettings', (_e, settings: AppSettings) =>
    store.saveSettings(settings)
  );
  ipcMain.handle('storage:exportSnapshot', () => store.exportSnapshot());
  ipcMain.handle('storage:importSnapshot', (_e, snapshot: KeepsakeDatabaseSnapshot) =>
    store.importSnapshot(snapshot)
  );
  ipcMain.handle('storage:clearAll', () => store.clearAll());

  // Auto-updater IPC
  ipcMain.handle('updater:getState', () => updaterState);
  ipcMain.handle('updater:check', async () => {
    if (!app.isPackaged) {
      setUpdaterState({ status: 'unsupported', checkedAt: Date.now() });
      return updaterState;
    }
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      setUpdaterState({
        status: 'error',
        errorMessage: err instanceof Error ? err.message : String(err),
        checkedAt: Date.now(),
      });
    }
    return updaterState;
  });
  ipcMain.handle('updater:download', async () => {
    if (!app.isPackaged) return updaterState;
    await autoUpdater.downloadUpdate();
    return updaterState;
  });
  ipcMain.handle('updater:install', () => {
    if (!app.isPackaged) return;
    isQuitting = true;
    autoUpdater.quitAndInstall(false, true);
  });
}

function setupAutoUpdater(): void {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    setUpdaterState({ status: 'checking', errorMessage: undefined });
  });
  autoUpdater.on('update-available', (info) => {
    setUpdaterState({
      status: 'available',
      availableVersion: info.version,
      progressPercent: 0,
      errorMessage: undefined,
      checkedAt: Date.now(),
    });
  });
  autoUpdater.on('update-not-available', () => {
    setUpdaterState({
      status: 'not-available',
      availableVersion: undefined,
      progressPercent: undefined,
      errorMessage: undefined,
      checkedAt: Date.now(),
    });
  });
  autoUpdater.on('download-progress', (progressObj) => {
    setUpdaterState({
      status: 'downloading',
      progressPercent: Math.round(progressObj.percent),
    });
  });
  autoUpdater.on('update-downloaded', (info) => {
    setUpdaterState({
      status: 'downloaded',
      availableVersion: info.version,
      progressPercent: 100,
      errorMessage: undefined,
    });
  });
  autoUpdater.on('error', (err) => {
    setUpdaterState({
      status: 'error',
      errorMessage: err instanceof Error ? err.message : String(err),
      checkedAt: Date.now(),
    });
  });

  if (app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {
        // Ignore offline errors on startup
      });
    }, 4500);
  }
}

const gotSingleLock = app.requestSingleInstanceLock();
if (!gotSingleLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    } else {
      createMainWindow();
    }
  });

  void app.whenReady().then(() => {
    store = new NativeKeepsakeStore(resolveDataDir());
    setupProtocol();
    registerIpcHandlers();
    setupTray();
    createMainWindow();
    setupAutoUpdater();
  });

  app.on('before-quit', () => {
    isQuitting = true;
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && isQuitting) {
      app.quit();
    }
  });
}
