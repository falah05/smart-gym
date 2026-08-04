import type { WorkoutSession } from '../types/workout';
import { buildSessionLabel } from '../types/workout';
import { openDb, SESSIONS_STORE } from './db';

const LEGACY_LOCALSTORAGE_KEY = 'fit_pump_workout_history';

/**
 * Migrasi 1x dari data lama di localStorage (versi sebelum pindah ke
 * IndexedDB). Sesi lama yang belum punya userId di-assign ke user yang
 * sedang login saat migrasi terjadi (supaya tidak hilang begitu saja).
 */
async function migrateFromLocalStorageIfNeeded(db: IDBDatabase, fallbackUserId: string): Promise<void> {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(LEGACY_LOCALSTORAGE_KEY);
  } catch {
    return;
  }
  if (!raw) return;

  try {
    const legacySessions: Partial<WorkoutSession>[] = JSON.parse(raw);
    if (!Array.isArray(legacySessions) || legacySessions.length === 0) {
      localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
      return;
    }

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SESSIONS_STORE, 'readwrite');
      const store = tx.objectStore(SESSIONS_STORE);

      for (const s of legacySessions) {
        const endDate = new Date(s.endTime ?? s.startTime ?? Date.now());
        const userName = s.userName ?? 'Tanpa Nama';
        const migrated: WorkoutSession = {
          id: s.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          userId: s.userId ?? fallbackUserId,
          startTime: s.startTime ?? endDate.toISOString(),
          endTime: s.endTime ?? endDate.toISOString(),
          totalReps: s.totalReps ?? 0,
          caloriesBurned: s.caloriesBurned ?? 0,
          totalWeightKg: s.totalWeightKg ?? 0,
          totalLengthM: s.totalLengthM ?? 0,
          exerciseMode: s.exerciseMode ?? 'Hip',
          autoFinished: s.autoFinished ?? false,
          deviceSummary: s.deviceSummary ?? '',
          userName,
          userAge: s.userAge ?? 0,
          label: s.label ?? buildSessionLabel(userName, endDate),
          bebanSetting: s.bebanSetting ?? 0,
          repTimestampsMs: s.repTimestampsMs ?? [],
        };
        store.put(migrated);
      }

      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal migrasi data lama'));
    });

    localStorage.removeItem(LEGACY_LOCALSTORAGE_KEY);
  } catch (err) {
    console.warn('Gagal migrasi riwayat lama dari localStorage:', err);
  }
}

export const StorageService = {
  /**
   * Ambil SEMUA riwayat milik userId tertentu — tidak ada limit/pagination
   * apapun, semua entri yang tersimpan pasti dikembalikan.
   */
  async loadHistory(userId: string): Promise<WorkoutSession[]> {
    try {
      const db = await openDb();
      await migrateFromLocalStorageIfNeeded(db, userId);

      return await new Promise<WorkoutSession[]>((resolve, reject) => {
        const tx = db.transaction(SESSIONS_STORE, 'readonly');
        const store = tx.objectStore(SESSIONS_STORE);
        const request = store.getAll();
        request.onsuccess = () => {
          const all = (request.result as WorkoutSession[]) ?? [];
          const mine = all.filter((s) => s.userId === userId);
          mine.sort(
            (a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()
          );
          resolve(mine);
        };
        request.onerror = () => reject(request.error ?? new Error('Gagal membaca riwayat'));
      });
    } catch (err) {
      console.error('Gagal memuat riwayat dari IndexedDB:', err);
      return [];
    }
  },

  async saveSession(session: WorkoutSession): Promise<void> {
    const db = await openDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SESSIONS_STORE, 'readwrite');
      tx.objectStore(SESSIONS_STORE).put(session);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan sesi'));
    });
  },

  async clearHistory(userId: string): Promise<void> {
    const db = await openDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SESSIONS_STORE, 'readwrite');
      const store = tx.objectStore(SESSIONS_STORE);
      const request = store.getAll();
      request.onsuccess = () => {
        const all = (request.result as WorkoutSession[]) ?? [];
        for (const s of all) {
          if (s.userId === userId) store.delete(s.id);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menghapus riwayat'));
    });
  },
};
