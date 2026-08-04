export type ExerciseMode = 'Hip' | 'Leg' | 'Arm';

export const EXERCISE_MODES: ExerciseMode[] = ['Hip', 'Leg', 'Arm'];

/**
 * Mapping ExerciseMode -> mode value BLE (opcode SET_MODE, param [0x01, mode]).
 * BELUM 100% terverifikasi — di HCI log hanya terlihat 3 nilai berbeda
 * (0x01, 0x02, 0x03) dikirim saat testing, tapi tidak ada konteks jelas
 * jenis latihan mana yang dipilih saat command itu dikirim.
 */
export const EXERCISE_MODE_MAP: Record<ExerciseMode, number> = {
  Hip: 0x01,
  Leg: 0x02,
  Arm: 0x03,
};

export interface WorkoutSession {
  id: string;
  userId: string;
  startTime: string; // ISO string
  endTime: string;
  totalReps: number;
  caloriesBurned: number;
  totalWeightKg: number;
  totalLengthM: number;
  exerciseMode: ExerciseMode;
  /** Kalau sesi berakhir otomatis karena target repetisi/waktu tercapai */
  autoFinished: boolean;
  /** "1 Device" atau "2 Device", + label device yang terhubung saat sesi ini */
  deviceSummary: string;
  /** Diisi otomatis dari akun yang sedang login (bukan lewat popup lagi) */
  userName: string;
  userAge: number;
  /** Format: NamaLengkap_TahunBulanTanggalJamMenitDetik, contoh: "Budi Santoso_20260714153045" */
  label: string;
  /** Nilai beban (kg) yang di-set ke alat selama sesi ini berlangsung */
  bebanSetting: number;
  /**
   * Waktu (ms sejak sesi dimulai) setiap kali 1 repetisi terdeteksi —
   * dipakai untuk 2 grafik di halaman detail History (reps/menit dan
   * detik/repetisi). Digabung dari SEMUA device yang terhubung saat itu.
   */
  repTimestampsMs: number[];
}

/** Format label sesuai revisi: NamaLengkap_TahunBulanTanggalJamMenitDetik */
export function buildSessionLabel(userName: string, date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const stamp =
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  const safeName = userName.trim() || 'Tanpa Nama';
  return `${safeName}_${stamp}`;
}

export function sessionDurationSeconds(session: WorkoutSession): number {
  return Math.round(
    (new Date(session.endTime).getTime() -
      new Date(session.startTime).getTime()) /
      1000
  );
}

/**
 * Metrik gabungan real-time dari 1 atau 2 device yang sedang terhubung.
 * `totalWeightKg` INTERNAL saja (dipakai untuk hitung kalori — akumulasi
 * kerja beban×repetisi sepanjang sesi), BUKAN yang ditampilkan di tile
 * "Total Beban" Monitoring.
 *
 * FIX: `totalBebanAktif` = beban_setting × jumlah device yang terhubung
 * (misal beban di-set 3kg dan 2 device terhubung, nilainya 6kg — karena
 * kedua device sama-sama menarik beban itu secara bersamaan). Sebelumnya
 * cuma menampilkan beban_setting mentah tanpa dikali jumlah device.
 */
export interface AggregateMetrics {
  totalReps: number;
  caloriesBurned: number;
  speedMps: number;
  totalWeightKg: number;
  totalLengthM: number;
  elapsedSeconds: number;
  totalBebanAktif: number;
}

export const emptyAggregateMetrics: AggregateMetrics = {
  totalReps: 0,
  caloriesBurned: 0,
  speedMps: 0,
  totalWeightKg: 0,
  totalLengthM: 0,
  elapsedSeconds: 0,
  totalBebanAktif: 0,
};
