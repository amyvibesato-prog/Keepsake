import { useCallback, useEffect, useRef, useState } from 'react';
import { getUpdaterAdapter } from '../storage/UpdaterAdapter';
import type { UpdaterAdapter, UpdaterState } from '../types/updater';

export interface UseUpdaterResult {
  state: UpdaterState;
  checkForUpdates: () => Promise<UpdaterState>;
  downloadUpdate: () => Promise<UpdaterState>;
  installUpdate: () => Promise<void>;
}

export function useUpdater(
  onNotify?: (message: string, type?: 'success' | 'info' | 'error') => void
): UseUpdaterResult {
  const adapterRef = useRef<UpdaterAdapter>(getUpdaterAdapter());
  const [state, setState] = useState<UpdaterState>(() => adapterRef.current.getState());

  useEffect(() => {
    const adapter = adapterRef.current;
    setState(adapter.getState());
    return adapter.subscribe((next) => {
      setState(next);
    });
  }, []);

  const checkForUpdates = useCallback(async () => {
    const next = await adapterRef.current.checkForUpdates();
    if (next.status === 'available' && next.availableVersion) {
      onNotify?.(`Доступне оновлення v${next.availableVersion}`, 'info');
    } else if (next.status === 'not-available') {
      onNotify?.('У вас встановлена актуальна версія', 'info');
    } else if (next.status === 'error' && next.errorMessage) {
      onNotify?.(next.errorMessage, 'error');
    }
    return next;
  }, [onNotify]);

  const downloadUpdate = useCallback(async () => {
    const next = await adapterRef.current.downloadUpdate();
    if (next.status === 'downloaded') {
      onNotify?.(
        `Оновлення v${next.availableVersion ?? ''} готове до встановлення`,
        'success'
      );
    } else if (next.status === 'error' && next.errorMessage) {
      onNotify?.(next.errorMessage, 'error');
    }
    return next;
  }, [onNotify]);

  const installUpdate = useCallback(async () => {
    await adapterRef.current.installUpdate();
    const after = adapterRef.current.getState();
    if (after.status === 'unsupported') {
      onNotify?.(
        'Встановлення оновлень доступне у десктопній версії Electron',
        'info'
      );
    } else if (after.status === 'error' && after.errorMessage) {
      onNotify?.(after.errorMessage, 'error');
    }
  }, [onNotify]);

  return {
    state,
    checkForUpdates,
    downloadUpdate,
    installUpdate,
  };
}
