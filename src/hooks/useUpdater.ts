import { useCallback, useEffect, useRef, useState } from 'react';
import type { AppLanguage } from '../i18n/types';
import { translate } from '../i18n/useI18n';
import { getUpdaterAdapter } from '../storage/UpdaterAdapter';
import type { UpdaterAdapter, UpdaterState } from '../types/updater';

export interface UseUpdaterResult {
  state: UpdaterState;
  checkForUpdates: () => Promise<UpdaterState>;
  downloadUpdate: () => Promise<UpdaterState>;
  installUpdate: () => Promise<void>;
}

export function useUpdater(
  onNotify?: (message: string, type?: 'success' | 'info' | 'error') => void,
  language: AppLanguage = 'uk'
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
      onNotify?.(
        translate(language, 'updater.updateAvailableToast', {
          version: next.availableVersion,
        }),
        'info'
      );
    } else if (next.status === 'not-available') {
      onNotify?.(translate(language, 'updater.upToDateToast'), 'info');
    } else if (next.status === 'error' && next.errorMessage) {
      onNotify?.(next.errorMessage, 'error');
    }
    return next;
  }, [onNotify, language]);

  const downloadUpdate = useCallback(async () => {
    const next = await adapterRef.current.downloadUpdate();
    if (next.status === 'downloaded') {
      onNotify?.(
        translate(language, 'updater.updateReadyToast', {
          version: next.availableVersion ?? '',
        }),
        'success'
      );
    } else if (next.status === 'error' && next.errorMessage) {
      onNotify?.(next.errorMessage, 'error');
    }
    return next;
  }, [onNotify, language]);

  const installUpdate = useCallback(async () => {
    await adapterRef.current.installUpdate();
    const after = adapterRef.current.getState();
    if (after.status === 'unsupported') {
      onNotify?.(translate(language, 'updater.electronOnlyToast'), 'info');
    } else if (after.status === 'error' && after.errorMessage) {
      onNotify?.(after.errorMessage, 'error');
    }
  }, [onNotify, language]);

  return {
    state,
    checkForUpdates,
    downloadUpdate,
    installUpdate,
  };
}
