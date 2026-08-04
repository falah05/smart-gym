/**
 * PENTING: Sistem auth ini LOKAL SEPENUHNYA (tersimpan di IndexedDB
 * browser/device kamu sendiri) — TIDAK ada server/cloud sama sekali,
 * karena app ini murni frontend (tidak ada backend). Cocok untuk
 * membedakan riwayat latihan antar anggota keluarga/teman yang pakai
 * device/browser yang sama, TAPI BUKAN sistem keamanan tingkat produksi
 * (tidak ada proteksi brute-force, reset password via email, dsb).
 * Password di-hash (SHA-256 + salt) sebelum disimpan, tapi jangan
 * gunakan password yang sama dengan akun penting lain.
 */
export interface User {
  id: string;
  username: string;
  fullName: string;
  age: number;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
}

/** Data user yang aman ditaruh di state/localStorage (tanpa hash/salt password) */
export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  age: number;
}

export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    age: user.age,
  };
}
