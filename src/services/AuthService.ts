import { openDb, USERS_STORE } from './db';
import { generateId } from './idGenerator';
import type { User, AuthUser } from '../types/auth';
import { toAuthUser } from '../types/auth';

const CURRENT_USER_KEY = 'fit_pump_current_user_id';

async function hashPassword(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const data = enc.encode(salt + password);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getUserByUsername(db: IDBDatabase, username: string): Promise<User | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(USERS_STORE, 'readonly');
    const index = tx.objectStore(USERS_STORE).index('username');
    const request = index.get(username);
    request.onsuccess = () => resolve((request.result as User) ?? null);
    request.onerror = () => reject(request.error ?? new Error('Gagal mencari user'));
  });
}

function getUserById(db: IDBDatabase, id: string): Promise<User | null> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(USERS_STORE, 'readonly');
    const request = tx.objectStore(USERS_STORE).get(id);
    request.onsuccess = () => resolve((request.result as User) ?? null);
    request.onerror = () => reject(request.error ?? new Error('Gagal mencari user'));
  });
}

interface AuthResult {
  success: boolean;
  error?: string;
  user?: AuthUser;
}

export const AuthService = {
  async signup(
    fullName: string,
    age: number,
    username: string,
    password: string
  ): Promise<AuthResult> {
    const trimmedUsername = username.trim().toLowerCase();
    const trimmedName = fullName.trim();

    if (!trimmedName) return { success: false, error: 'Nama lengkap wajib diisi.' };
    if (!age || age <= 0) return { success: false, error: 'Umur wajib diisi dengan benar.' };
    if (!trimmedUsername) return { success: false, error: 'Username wajib diisi.' };
    if (password.length < 6)
      return { success: false, error: 'Password minimal 6 karakter.' };

    try {
      const db = await openDb();
      const existing = await getUserByUsername(db, trimmedUsername);
      if (existing) {
        return { success: false, error: 'Username sudah dipakai, pilih yang lain.' };
      }

      const salt = generateSalt();
      const passwordHash = await hashPassword(password, salt);
      const user: User = {
        id: generateId(),
        username: trimmedUsername,
        fullName: trimmedName,
        age,
        passwordHash,
        passwordSalt: salt,
        createdAt: new Date().toISOString(),
      };

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(USERS_STORE, 'readwrite');
        tx.objectStore(USERS_STORE).add(user);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Gagal membuat akun'));
      });

      AuthService.persistSession(user.id);
      return { success: true, user: toAuthUser(user) };
    } catch (err) {
      console.error('Signup error:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Gagal membuat akun.',
      };
    }
  },

  async login(username: string, password: string): Promise<AuthResult> {
    const trimmedUsername = username.trim().toLowerCase();
    if (!trimmedUsername || !password) {
      return { success: false, error: 'Username dan password wajib diisi.' };
    }

    try {
      const db = await openDb();
      const user = await getUserByUsername(db, trimmedUsername);
      if (!user) return { success: false, error: 'Username tidak ditemukan.' };

      const hash = await hashPassword(password, user.passwordSalt);
      if (hash !== user.passwordHash) {
        return { success: false, error: 'Password salah.' };
      }

      AuthService.persistSession(user.id);
      return { success: true, user: toAuthUser(user) };
    } catch (err) {
      console.error('Login error:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Gagal login.',
      };
    }
  },

  logout(): void {
    try {
      localStorage.removeItem(CURRENT_USER_KEY);
    } catch {
      // tidak masalah kalau localStorage tidak bisa diakses
    }
  },

  persistSession(userId: string): void {
    try {
      localStorage.setItem(CURRENT_USER_KEY, userId);
    } catch {
      // sesi tidak akan bertahan setelah reload, tapi login tetap berhasil untuk saat ini
    }
  },

  /** Dipanggil saat app dibuka — cek apakah ada sesi login tersimpan */
  async restoreSession(): Promise<AuthUser | null> {
    let userId: string | null = null;
    try {
      userId = localStorage.getItem(CURRENT_USER_KEY);
    } catch {
      return null;
    }
    if (!userId) return null;

    try {
      const db = await openDb();
      const user = await getUserById(db, userId);
      return user ? toAuthUser(user) : null;
    } catch (err) {
      console.error('Gagal restore sesi login:', err);
      return null;
    }
  },
};
