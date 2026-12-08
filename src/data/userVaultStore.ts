import type { CapturedPhoto, PhotostripLayout } from '../types/studio';

export interface SavedPhotostrip {
  id: string;
  dataUrl: string;
  templateId: string;
  templateName: string;
  layout: PhotostripLayout;
  photoCount: number;
  caption: string;
  createdAt: string;
  signature?: string; // prevents duplicate saves of the exact same strip
}

export interface UserVaultData {
  email: string;
  gallery: CapturedPhoto[]; // Ảnh gốc chưa ghép
  collections: SavedPhotostrip[]; // Ảnh đã ghép khung Photostrip
  updatedAt: number;
}

const DB_NAME = 'lumibooth_user_vault_db';
const STORE_NAME = 'vaults';
const DB_VERSION = 1;

function normalizeKey(email: string): string {
  return email.trim().toLowerCase();
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'email' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadUserVault(email: string): Promise<UserVaultData> {
  const key = normalizeKey(email);
  const empty: UserVaultData = { email: key, gallery: [], collections: [], updatedAt: Date.now() };
  if (!key || typeof indexedDB === 'undefined') return empty;
  try {
    const db = await openVaultDb();
    return await new Promise<UserVaultData>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(key);
      getReq.onsuccess = () => {
        const res = getReq.result as UserVaultData | undefined;
        if (res && Array.isArray(res.gallery) && Array.isArray(res.collections)) {
          resolve(res);
        } else {
          resolve(empty);
        }
      };
      getReq.onerror = () => resolve(empty);
    });
  } catch {
    return empty;
  }
}

export async function saveUserVault(
  email: string,
  gallery: CapturedPhoto[],
  collections: SavedPhotostrip[]
): Promise<void> {
  const key = normalizeKey(email);
  if (!key || typeof indexedDB === 'undefined') return;
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const payload: UserVaultData = {
        email: key,
        gallery: gallery.slice(0, 80),
        collections: collections.slice(0, 60),
        updatedAt: Date.now(),
      };
      store.put(payload);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore quota/private-mode errors gracefully
  }
}
