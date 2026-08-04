/**
 * Abstraction layer BLE — dibuat supaya UI (React components) tidak
 * bergantung langsung pada implementasi Web Bluetooth (browser/Electron)
 * ataupun native plugin (Capacitor). Saat pindah target platform, cukup
 * ganti implementasi service-nya, UI tidak perlu disentuh.
 */

export type BleConnectionState =
  | 'disconnected'
  | 'scanning'
  | 'connecting'
  | 'connected';

export interface BleDeviceInfo {
  id: string; // deviceId (Web Bluetooth) atau device address (Capacitor)
  name: string;
  rssi?: number;
}

/**
 * Data live per-device. "reps" dihitung dari peak detection sinyal sensor
 * mentah (lihat RepDetector) — bukan langsung dari device (device belum
 * terbukti mengirim counter reps eksplisit).
 */
export interface LiveWorkoutData {
  reps: number;
  elapsedSeconds: number;
  /** Nilai channel sensor mentah terakhir — untuk debug/kalibrasi RepDetector */
  rawChannel: number;
  /** Kecepatan real-time (m/s), dihitung dari laju perubahan sinyal sensor per notifikasi */
  instantSpeedMps: number;
  strokeChannel: number;
}

export const emptyLiveData: LiveWorkoutData = {
  reps: 0,
  elapsedSeconds: 0,
  rawChannel: 0,
  instantSpeedMps: 0,
  strokeChannel: 0,
};

/** Level baterai 0-100, atau null kalau device tidak mendukung Battery Service */
export type BatteryLevel = number | null;

/**
 * Interface yang harus diimplementasikan oleh setiap "driver" BLE
 * (Web Bluetooth untuk browser/Electron, atau Capacitor BLE plugin
 * untuk Android/iOS native).
 */
export interface IBleService {
  getState(): BleConnectionState;
  onStateChange(callback: (state: BleConnectionState) => void): void;

  /** Cek apakah implementasi ini bisa jalan di environment saat ini (per-instance, bukan hardcoded satu implementasi) */
  isSupported(): boolean;

  /** Meminta user memilih device (Web Bluetooth) atau scan lalu return list (Capacitor) */
  requestDevice(): Promise<BleDeviceInfo | null>;

  connect(device: BleDeviceInfo): Promise<boolean>;
  disconnect(): Promise<void>;

  onLiveData(callback: (data: LiveWorkoutData) => void): void;
  onBatteryChange(callback: (level: BatteryLevel) => void): void;

  /** level dalam satuan beban (3-30), bukan raw device value */
  setResistanceLevel(beban: number): Promise<void>;
  /** mode dalam value BLE (lihat EXERCISE_MODE_MAP di types/workout.ts) */
  setMode(mode: number): Promise<void>;
  startSession(): Promise<void>;
  stopSession(): Promise<LiveWorkoutData>;
}
