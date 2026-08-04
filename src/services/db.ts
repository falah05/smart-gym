/**
 * Satu koneksi IndexedDB dipakai bersama oleh StorageService (riwayat
 * latihan) dan AuthService (akun user) — supaya tidak ada konflik versi
 * antar 2 koneksi terpisah ke database yang sama.
 */
export const DB_NAME = 'fit_pump_bot_db';
export const DB_VERSION = 2;
export const SESSIONS_STORE = 'sessions';
export const USERS_STORE = 'users';

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di environment ini.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SESSIONS_STORE)) {
        db.createObjectStore(SESSIONS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(USERS_STORE)) {
        const userStore = db.createObjectStore(USERS_STORE, { keyPath: 'id' });
        userStore.createIndex('username', 'username', { unique: true });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Gagal membuka IndexedDB'));
  });

  return dbPromise;
}
