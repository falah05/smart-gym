/**
 * ============================================================
 * KONSTANTA ESTIMASI METRIK LATIHAN
 * ============================================================
 * Device belum terbukti mengirim kalori/kecepatan/panjang tarikan
 * secara langsung (belum ketemu di log manapun). Nilai-nilai di bawah
 * ini dipakai untuk MENGESTIMASI metrik tersebut dari jumlah repetisi
 * yang terdeteksi + level beban yang di-set user, berdasarkan rumus
 * fisika sederhana (kerja mekanik). SEMUA konstanta ini bisa & PERLU
 * dikalibrasi ulang setelah ada data lapangan (misal: bandingkan
 * dengan jam tangan fitness / perhitungan manual saat uji coba alat).
 */

/** Estimasi panjang kabel yang tertarik per 1 repetisi (meter) */
export const STROKE_LENGTH_METERS = 1.0;
export const METERS_PER_CHANNEL = 0.00614;

export function channelDeltaToMeter(channel: number){
  return Math.abs(channel) * METERS_PER_CHANNEL;
}

// Total Jarak
let totalStrokeDistance = 0;

export function addStrokeDistance(channel: number){
  totalStrokeDistance += channelDeltaToMeter(channel);
}

export function getTotalStrokeDistance(){
  return totalStrokeDistance;
}

export function resetStrokeDistance(){
  totalStrokeDistance = 0;
}

/** Gravitasi bumi (m/s^2), untuk menghitung kerja mekanik W = m·g·h */
export const GRAVITY = 9.8;

/**
 * Efisiensi mekanik otot manusia saat mengubah energi kimia jadi
 * kerja mekanik — umumnya berkisar 20-25% pada aktivitas resistance
 * training. Dipakai untuk mengubah kerja mekanik (Joule) jadi estimasi
 * kalori yang benar-benar dibakar tubuh (lebih besar dari kerja mekanik
 * murni karena tubuh tidak 100% efisien).
 */
export const MUSCLE_EFFICIENCY = 0.23;

/** 1 kkal = 4184 Joule */
export const JOULES_PER_KCAL = 4184;

/**
 * Estimasi kalori (kkal) dari akumulasi kerja "beban x repetisi" (kg)
 * yang sudah terjadi (accumulatedWorkKg — lihat App.tsx, dihitung
 * INKREMENTAL setiap repetisi baru terdeteksi memakai beban yang aktif
 * PERSIS saat repetisi itu terjadi, bukan retroaktif pakai beban
 * terakhir untuk semua repetisi — supaya akurat walau beban diubah
 * di tengah sesi), dikali jarak tarikan PER REPETISI.
 */
export function estimateCalories(accumulatedWorkKg: number): number {
  const workJoules = accumulatedWorkKg * GRAVITY * STROKE_LENGTH_METERS;
  return workJoules / (JOULES_PER_KCAL * MUSCLE_EFFICIENCY);
}

/**
 * ============================================================
 * KECEPATAN REAL-TIME
 * ============================================================
 * Dihitung dari laju perubahan sinyal sensor mentah di SETIAP
 * notifikasi BLE yang masuk, dikonversi ke m/s.
 *
 * CHANNEL_SWING_PER_REP: estimasi berapa besar perubahan nilai sensor
 * mentah dari titik rest ke puncak tarikan penuh. BELUM dikalibrasi
 * dengan data tarikan aktif asli.
 */
export const CHANNEL_SWING_PER_REP = 200;
export const METERS_PER_CHANNEL_UNIT = STROKE_LENGTH_METERS / CHANNEL_SWING_PER_REP;

/** Smoothing (0-1) untuk kecepatan instan supaya tidak terlalu "kasar" tiap notifikasi */
export const SPEED_SMOOTHING = 0.3;

/** Kalau tidak ada notifikasi baru selama ini (ms), kecepatan dipaksa balik ke 0 */
export const SPEED_IDLE_TIMEOUT_MS = 1200;

/**
 * FIX bug "kecepatan tetap 0.02 m/s saat idle": device ternyata terus
 * mengirim notifikasi telemetri walau tidak ditarik (bukan berhenti
 * total), isinya noise ADC kecil (~beberapa unit). Noise sekecil itu
 * tetap menghasilkan angka kecepatan non-nol lewat perhitungan delta/dt,
 * dan exponential smoothing tidak pernah benar-benar menyentuh 0 selama
 * ada input noise terus-menerus setiap notifikasi.
 *
 * Fix: delta sinyal di bawah DEADBAND ini dianggap NOL (bukan gerakan
 * sungguhan) sebelum masuk ke perhitungan kecepatan — jadi begitu hanya
 * ada noise, kecepatan yang dihitung akan konsisten 0 dan smoothing pun
 * konvergen ke 0.00 asli, bukan tersangkut di residu kecil.
 */
export const SPEED_DEADBAND_CHANNEL_UNITS = 15;

/** Batas maksimum jarum speedometer di UI (m/s) — kecepatan tarikan wajar diperkirakan tidak jauh melebihi ini */
export const SPEED_GAUGE_MAX_MPS = 3;
