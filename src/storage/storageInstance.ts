import { FileSystemAdapter } from './FileSystemAdapter';
import { IndexedDBAdapter } from './IndexedDBAdapter';
import type { StorageAdapter } from './StorageAdapter';

export const indexedDBAdapter = new IndexedDBAdapter();
export const fileSystemAdapter = new FileSystemAdapter();

/**
 * Active default StorageAdapter for the web / AI Studio sandbox.
 * Switching to FileSystemAdapter or a future Electron IPC adapter only requires
 * changing this binding.
 */
export function getActiveStorageAdapter(): StorageAdapter {
  return indexedDBAdapter;
}
