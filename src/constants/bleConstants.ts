/**
 * ============================================================
 * UUID & opcode di bawah ini SUDAH TERVERIFIKASI dari analisis
 * nRF Connect + Bluetooth HCI snoop log pada device REALTEK-C904
 * (2 log berbeda: 1 log fokus command resistance, 1 log berisi
 * 2 koneksi device simultan).
 * ============================================================
 */

export const BLE_CONFIG = {
  // Kedua device sama-sama diawali "REALTEK" — filter generik ini
  // dipakai untuk kedua slot, user pilih device spesifik saat dialog
  // pemilihan device muncul (543D atau C904).
  deviceNamePrefix: 'Realtek',

  serviceUuid: '54430001-0354-432d-4a53-2d5031fbffff',
  writeCharacteristicUuid: '0000ffe1-0000-1000-8000-00805f9b34fb',
  notifyCharacteristicUuid: '0000ffe2-0000-1000-8000-00805f9b34fb',
} as const;

/**
 * ============================================================
 * BATERAI — TERVERIFIKASI dari log traffic app TT BOT resmi
 * ============================================================
 * Riwayat: 2 hipotesis sebelumnya (Standard GATT Battery Service, lalu
 * byte di respons DEVICE_INFO) TERBUKTI SALAH/tidak tersedia di device ini.
 *
 * Setelah user mengirim log HCI snoop SAAT APP TT BOT RESMI terhubung
 * (dengan screenshot pembanding: device A=76%, device B=82%), ditemukan:
 * byte index 9 di FRAME TELEMETRI RUTIN (opcode 0x01, format 20-byte yang
 * sama dipakai untuk baca sensor reps) berisi PERSIS nilai baterai:
 * - Device A: byte[9] = 76 (konstan di 229 sample) = cocok 76% di layar TT BOT
 * - Device B: byte[9] = 82 (konstan di 199 sample) = cocok 82% di layar TT BOT
 * Match exact, tanpa konversi apapun (raw byte = persentase langsung).
 *
 * Artinya baterai TIDAK perlu command terpisah — sudah otomatis terkirim
 * di setiap notifikasi telemetri, jadi update-nya sudah real-time secara
 * alami mengikuti device (tidak perlu polling manual lagi).
 */
export const TELEMETRY_BATTERY_BYTE_INDEX = 9;

/**
 * Standard Bluetooth SIG Battery Service — sudah dicoba (UUID eksplisit)
 * tapi device ini TIDAK mendukungnya. Konstanta ini disimpan sebagai
 * fallback kalau suatu saat dites di device lain yang mendukung standar
 * BLE SIG, tapi untuk device REALTEK ini sumber utamanya sekarang byte
 * telemetri di atas.
 */
export const BATTERY_CONFIG = {
  serviceUuid: '0000180f-0000-1000-8000-00805f9b34fb',
  levelCharacteristicUuid: '00002a19-0000-1000-8000-00805f9b34fb',
} as const;

/** Refresh baterai berkala (kalau Standard GATT tersedia) supaya tetap real-time */
export const BATTERY_REFRESH_INTERVAL_MS = 30000;

/**
 * Opcode yang teridentifikasi dari HCI snoop log.
 * Header tetap: [0x5a, 0x21, OPCODE, 0x10, ...params, CRC_hi, CRC_lo]
 */
export const BLE_OPCODES = {
  /** Muncul di awal koneksi — handshake, param [0x00] */
  INIT: 0x0c,
  /** Muncul setelah INIT — kemungkinan request device info/status, param [0x00] */
  DEVICE_INFO: 0x23,
  /** START SESSION — dikirim sebelum kontrol resistance dimulai, param [0x00] */
  START_SESSION: 0x0a,
  /** SET RESISTANCE/BEBAN — param [0x02, 0x00, raw_value], terverifikasi dari log */
  SET_RESISTANCE: 0x02,
  /** SET MODE LATIHAN (Hip/Leg/Arm) — param [0x01, mode], terlihat di log (nilai 0x01/0x02/0x03) */
  SET_MODE: 0x06,
} as const;

/**
 * ============================================================
 * FORMULA BEBAN (resistance)
 * ============================================================
 * REVISI: beban yang di-set di UI dikirim LANGSUNG sebagai raw value
 * ke device (tanpa konversi/interpolasi apapun) — set ke 5 di UI akan
 * mengirim raw byte = 5 ke device. Ini permintaan eksplisit setelah
 * mapping interpolasi 9-level sebelumnya ternyata tidak sesuai di alat
 * asli. Command asli tetap format [0x02, 0x00, raw] + CRC16 yang sama
 * seperti yang terverifikasi dari log — hanya nilai raw-nya yang berubah.
 */
export const BEBAN_MIN = 3;
export const BEBAN_MAX = 30;

/** Konversi beban (3-30) -> raw byte yang dikirim ke device (1:1, langsung) */
export function bebanToRawValue(beban: number): number {
  return Math.min(BEBAN_MAX, Math.max(BEBAN_MIN, Math.round(beban)));
}

/**
 * PENTING — masih belum terverifikasi dari log manapun:
 * - Command STOP_SESSION belum teridentifikasi
 * - Formula pasti reps/kalori dari device belum ketemu — log ke-2
 *   (2 device simultan) hanya berisi notifikasi telemetri idle/noise,
 *   tidak ada gerakan tarikan yang jelas. Karena itu, "repetisi" di
 *   app ini dihitung dengan PEAK DETECTION dari sinyal sensor mentah
 *   (lihat src/services/RepDetector.ts) + estimasi fisika untuk
 *   kalori/kecepatan/panjang tarikan (lihat metricsConstants.ts).
 *   Ini best-effort sampai ada log baru yang menangkap tarikan aktif.
 */
