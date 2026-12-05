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

export interface KeepsakeDesktopBridge {
  updater?: KeepsakeDesktopUpdaterBridge;
}

declare global {
  interface Window {
    keepsakeDesktop?: KeepsakeDesktopBridge;
  }
}
