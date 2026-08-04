/**
 * crypto.randomUUID() HANYA tersedia di secure context (HTTPS/localhost).
 * Di Electron yang load lewat file://, atau saat app diakses lewat HTTP
 * biasa (bukan localhost), crypto.randomUUID bisa undefined dan throw
 * error — ini kemungkinan besar penyebab tombol "Simpan ke Riwayat"
 * terlihat tidak berfungsi (exception terjadi sebelum sampai ke
 * localStorage.setItem, tapi tidak ada pesan error yang terlihat user).
 *
 * Fungsi ini selalu berhasil generate ID unik, secure context atau tidak.
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch {
      // fall through ke fallback manual di bawah
    }
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
