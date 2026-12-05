import { FileSystemAdapter } from './FileSystemAdapter';
import { IndexedDBAdapter } from './IndexedDBAdapter';
import { NativeFsAdapter } from './NativeFsAdapter';
import type { StorageAdapter } from './StorageAdapter';

export const indexedDBAdapter = new IndexedDBAdapter();
export const fileSystemAdapter = new FileSystemAdapter();
export const nativeFsAdapter = new NativeFsAdapter();

/**
 * Active StorageAdapter: uses NativeFsAdapter (D:\KeepsakeData\db.json) in Electron,
 * and falls back to IndexedDBAdapter in web/AI Studio sandbox.
 */
export function getActiveStorageAdapter(): StorageAdapter {
  if (typeof window !== 'undefined' && window.keepsakeDesktop?.storage) {
    return nativeFsAdapter;
  }
  return indexedDBAdapter;
}
