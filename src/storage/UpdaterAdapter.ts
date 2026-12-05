import type {
  KeepsakeDesktopUpdaterBridge,
  UpdaterAdapter,
  UpdaterListener,
  UpdaterState,
} from '../types/updater';

export const APP_VERSION = '1.0.1';

function createInitialState(isWebFallback: boolean): UpdaterState {
  return {
    status: 'idle',
    currentVersion: APP_VERSION,
    isWebFallback,
  };
}

/**
 * Native Electron adapter bridging to `window.keepsakeDesktop.updater`
 * (electron-updater / GitHub Releases channel).
 */
class ElectronUpdaterAdapter implements UpdaterAdapter {
  private state: UpdaterState;
  private listeners = new Set<UpdaterListener>();
  private bridge: KeepsakeDesktopUpdaterBridge;

  constructor(bridge: KeepsakeDesktopUpdaterBridge) {
    this.bridge = bridge;
    this.state = createInitialState(false);

    if (typeof bridge.getState === 'function') {
      Promise.resolve(bridge.getState())
        .then((remoteState) => {
          if (remoteState) {
            this.setState({ ...remoteState, currentVersion: remoteState.currentVersion || APP_VERSION, isWebFallback: false });
          }
        })
        .catch(() => {
          // Keep default idle state if initial IPC query fails
        });
    }

    if (typeof bridge.onStatusChange === 'function') {
      bridge.onStatusChange((nextState) => {
        this.setState({
          ...nextState,
          currentVersion: nextState.currentVersion || APP_VERSION,
          isWebFallback: false,
        });
      });
    }
  }

  private setState(next: UpdaterState) {
    this.state = next;
    for (const cb of this.listeners) {
      cb(this.state);
    }
  }

  getState(): UpdaterState {
    return this.state;
  }

  async checkForUpdates(): Promise<UpdaterState> {
    this.setState({
      ...this.state,
      status: 'checking',
      errorMessage: undefined,
    });
    try {
      const result = await this.bridge.checkForUpdates();
      if (result) {
        this.setState({
          ...result,
          currentVersion: result.currentVersion || APP_VERSION,
          checkedAt: Date.now(),
          isWebFallback: false,
        });
      }
      return this.state;
    } catch (err) {
      this.setState({
        ...this.state,
        status: 'error',
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Не вдалося перевірити оновлення на GitHub.',
      });
      return this.state;
    }
  }

  async downloadUpdate(): Promise<UpdaterState> {
    this.setState({
      ...this.state,
      status: 'downloading',
      progressPercent: this.state.progressPercent ?? 0,
      errorMessage: undefined,
    });
    try {
      const result = await this.bridge.downloadUpdate();
      if (result) {
        this.setState({
          ...result,
          currentVersion: result.currentVersion || APP_VERSION,
          isWebFallback: false,
        });
      }
      return this.state;
    } catch (err) {
      this.setState({
        ...this.state,
        status: 'error',
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Не вдалося завантажити оновлення.',
      });
      return this.state;
    }
  }

  async installUpdate(): Promise<void> {
    try {
      await this.bridge.installUpdate();
    } catch (err) {
      this.setState({
        ...this.state,
        status: 'error',
        errorMessage:
          err instanceof Error
            ? err.message
            : 'Не вдалося запустити встановлення оновлення.',
      });
    }
  }

  subscribe(cb: UpdaterListener): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}

/**
 * Web-sandbox fallback adapter so all GitHub Releases updater states
 * (checking -> available -> downloading -> downloaded -> unsupported in web)
 * can be inspected and tested outside Electron.
 */
class WebSandboxUpdaterAdapter implements UpdaterAdapter {
  private state: UpdaterState = createInitialState(true);
  private listeners = new Set<UpdaterListener>();
  private activeTimer: number | null = null;

  private setState(next: UpdaterState) {
    this.state = next;
    for (const cb of this.listeners) {
      cb(this.state);
    }
  }

  private clearActiveTimer() {
    if (this.activeTimer !== null) {
      window.clearTimeout(this.activeTimer);
      this.activeTimer = null;
    }
  }

  getState(): UpdaterState {
    return this.state;
  }

  async checkForUpdates(): Promise<UpdaterState> {
    if (this.state.status === 'checking' || this.state.status === 'downloading') {
      return this.state;
    }

    this.clearActiveTimer();
    this.setState({
      ...this.state,
      status: 'checking',
      errorMessage: undefined,
      progressPercent: undefined,
    });

    return new Promise((resolve) => {
      this.activeTimer = window.setTimeout(() => {
        this.activeTimer = null;
        this.setState({
          status: 'available',
          currentVersion: APP_VERSION,
          availableVersion: '1.1.0',
          releaseNotes:
            'Демонстраційний реліз (веб-пісочниця): покращено роботу календаря нагадувань та синхронізацію локального сховища.',
          checkedAt: Date.now(),
          isWebFallback: true,
        });
        resolve(this.state);
      }, 650);
    });
  }

  async downloadUpdate(): Promise<UpdaterState> {
    if (this.state.status !== 'available' && this.state.status !== 'error') {
      return this.state;
    }

    this.clearActiveTimer();
    const version = this.state.availableVersion ?? '1.1.0';
    const steps = [14, 32, 56, 78, 94, 100];

    this.setState({
      ...this.state,
      status: 'downloading',
      availableVersion: version,
      progressPercent: 0,
      errorMessage: undefined,
    });

    return new Promise((resolve) => {
      let stepIndex = 0;

      const tick = () => {
        const pct = steps[stepIndex];
        stepIndex += 1;

        if (pct < 100) {
          this.setState({
            ...this.state,
            status: 'downloading',
            availableVersion: version,
            progressPercent: pct,
          });
          this.activeTimer = window.setTimeout(tick, 220);
        } else {
          this.activeTimer = null;
          this.setState({
            ...this.state,
            status: 'downloaded',
            availableVersion: version,
            progressPercent: 100,
          });
          resolve(this.state);
        }
      };

      this.activeTimer = window.setTimeout(tick, 200);
    });
  }

  async installUpdate(): Promise<void> {
    this.clearActiveTimer();
    this.setState({
      ...this.state,
      status: 'unsupported',
      errorMessage:
        'Перезапуск і встановлення релізів GitHub працюють у десктопній збірці Electron.',
    });
  }

  subscribe(cb: UpdaterListener): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}

let cachedAdapter: UpdaterAdapter | null = null;

export function getUpdaterAdapter(): UpdaterAdapter {
  if (cachedAdapter) return cachedAdapter;

  if (typeof window !== 'undefined' && window.keepsakeDesktop?.updater) {
    cachedAdapter = new ElectronUpdaterAdapter(window.keepsakeDesktop.updater);
  } else {
    cachedAdapter = new WebSandboxUpdaterAdapter();
  }

  return cachedAdapter;
}
