import type {
  IBleService,
  BleConnectionState,
  BleDeviceInfo,
  LiveWorkoutData,
  BatteryLevel,
} from '../types/ble';
import { emptyLiveData } from '../types/ble';
import {
  BLE_CONFIG,
  BLE_OPCODES,
  BATTERY_CONFIG,
  BATTERY_REFRESH_INTERVAL_MS,
  TELEMETRY_BATTERY_BYTE_INDEX,
  bebanToRawValue,
} from '../constants/bleConstants';
import {
  METERS_PER_CHANNEL_UNIT,
  SPEED_SMOOTHING,
  SPEED_IDLE_TIMEOUT_MS,
  SPEED_DEADBAND_CHANNEL_UNITS,
} from '../constants/metricsConstants';
import { buildCommand } from './crc16';
import { RepDetector } from './RepDetector';

/**
 * Implementasi BLE menggunakan Web Bluetooth API.
 * Berfungsi di: Chrome/Edge desktop, Chrome Android, dan Electron
 * (Chromium-based). TIDAK berfungsi di Safari/iOS, dan TIDAK berfungsi
 * di WebView Capacitor — untuk itu gunakan CapacitorBluetoothService.
 *
 * Setiap instance class ini merepresentasikan SATU koneksi device.
 * Untuk 2 alat gym sekaligus, buat 2 instance terpisah (lihat
 * src/hooks/useBleManager.ts — dipanggil 2x di App.tsx).
 */
export class WebBluetoothService implements IBleService {
  private state: BleConnectionState = 'disconnected';
  private stateListeners: Array<(s: BleConnectionState) => void> = [];
  private dataListeners: Array<(d: LiveWorkoutData) => void> = [];
  private batteryListeners: Array<(level: BatteryLevel) => void> = [];

  private device: BluetoothDevice | null = null;
  private writeChar: BluetoothRemoteGATTCharacteristic | null = null;
  private notifyChar: BluetoothRemoteGATTCharacteristic | null = null;
  private batteryChar: BluetoothRemoteGATTCharacteristic | null = null;
  private batteryRefreshInterval: number | null = null;

  private repDetector = new RepDetector();
  private reps = 0;
  private rawChannel = 0;
  private instantSpeedMps = 0;
  private lastSample: { value: number; time: number } | null = null;
  private sessionStart: number | null = null;
  private tickInterval: number | null = null;

  /** FIX: dulu dicek via static WebBluetoothService.isSupported() yang
   * di-hardcode di hook terlepas dari implementasi mana yang aktif —
   * akibatnya CapacitorBluetoothService pun ikut ke-flag "tidak didukung"
   * di app mobile. Sekarang instance method supaya hook bisa panggil
   * lewat serviceRef.current.isSupported() sesuai implementasi aktif. */
  isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
  }

  getState(): BleConnectionState {
    return this.state;
  }

  onStateChange(callback: (state: BleConnectionState) => void): void {
    this.stateListeners.push(callback);
  }

  private setState(s: BleConnectionState) {
    this.state = s;
    this.stateListeners.forEach((cb) => cb(s));
  }

  onLiveData(callback: (data: LiveWorkoutData) => void): void {
    this.dataListeners.push(callback);
  }

  onBatteryChange(callback: (level: BatteryLevel) => void): void {
    this.batteryListeners.push(callback);
  }

  private emitLiveData() {
    const elapsed = this.sessionStart
      ? Math.floor((Date.now() - this.sessionStart) / 1000)
      : 0;
    const data: LiveWorkoutData = {
      reps: this.reps,
      elapsedSeconds: elapsed,
      rawChannel: this.rawChannel,
      instantSpeedMps: this.instantSpeedMps,
      strokeChannel: this.repDetector.getStrokeChannel(),
    };
    this.dataListeners.forEach((cb) => cb(data));
  }

  async requestDevice(): Promise<BleDeviceInfo | null> {
    if (!this.isSupported()) {
      throw new Error(
        'Web Bluetooth tidak didukung di browser ini. Gunakan Chrome/Edge, atau bungkus dengan Electron.'
      );
    }

    this.setState('scanning');
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: BLE_CONFIG.deviceNamePrefix }],
        optionalServices: [BLE_CONFIG.serviceUuid, BATTERY_CONFIG.serviceUuid],
      });

      this.device = device;
      this.setState('disconnected');
      return { id: device.id, name: device.name ?? '(tanpa nama)' };
    } catch (err) {
      this.setState('disconnected');
      console.warn('requestDevice dibatalkan atau gagal:', err);
      return null;
    }
  }

  async connect(_device: BleDeviceInfo): Promise<boolean> {
    if (!this.device) return false;
    this.setState('connecting');

    try {
      const server = await this.device.gatt?.connect();
      if (!server) throw new Error('Gagal membuka GATT server');

      const service = await server.getPrimaryService(BLE_CONFIG.serviceUuid);
      this.writeChar = await service.getCharacteristic(
        BLE_CONFIG.writeCharacteristicUuid
      );
      this.notifyChar = await service.getCharacteristic(
        BLE_CONFIG.notifyCharacteristicUuid
      );

      await this.notifyChar.startNotifications();
      this.notifyChar.addEventListener(
        'characteristicvaluechanged',
        this.handleNotify
      );

      this.device.addEventListener('gattserverdisconnected', () => {
        this.setState('disconnected');
      });

      this.setState('connected');

      // Handshake: INIT + DEVICE_INFO. START_SESSION TIDAK dikirim di sini
      // lagi — sekarang menunggu tombol "Start Latihan" eksplisit (lihat
      // startSession(), dipanggil dari beginWorkout() di hook).
      await this.sendCommand(BLE_OPCODES.INIT, [0x00]);
      await this.sendCommand(BLE_OPCODES.DEVICE_INFO, [0x00]);

      // Battery: HANYA lewat Standard GATT Battery Service kalau device
      // memang mendukungnya. (Hipotesis baca dari respons DEVICE_INFO
      // SUDAH DIHAPUS setelah terbukti salah — byte yang dikira baterai
      // ternyata konstan, bukan data baterai asli. Lihat bleConstants.ts)
      await this.setupStandardBatteryService(server);
      if (this.batteryChar) {
        this.batteryRefreshInterval = window.setInterval(() => {
          this.refreshBattery();
        }, BATTERY_REFRESH_INTERVAL_MS);
      }

      return true;
    } catch (err) {
      console.error('BLE connect error:', err);
      this.setState('disconnected');
      return false;
    }
  }

  private async refreshBattery(): Promise<void> {
    if (!this.batteryChar) return;
    try {
      const value = await this.batteryChar.readValue();
      this.emitBatteryLevel(value.getUint8(0));
    } catch (err) {
      console.warn('Gagal refresh battery via GATT standar:', err);
    }
  }

  private async setupStandardBatteryService(server: BluetoothRemoteGATTServer): Promise<void> {
    try {
      const batteryService = await server.getPrimaryService(BATTERY_CONFIG.serviceUuid);
      this.batteryChar = await batteryService.getCharacteristic(
        BATTERY_CONFIG.levelCharacteristicUuid
      );

      const initialValue = await this.batteryChar.readValue();
      this.emitBatteryLevel(initialValue.getUint8(0));

      try {
        await this.batteryChar.startNotifications();
        this.batteryChar.addEventListener('characteristicvaluechanged', (event) => {
          const target = event.target as BluetoothRemoteGATTCharacteristic;
          if (target.value) this.emitBatteryLevel(target.value.getUint8(0));
        });
      } catch {
        // Notify tidak didukung — initial read + polling berkala tetap jalan
      }
    } catch {
      // Device ini sepertinya memang tidak mengimplementasikan Standard
      // Battery Service — battery akan tampil "N/A" di UI. Lihat README
      // untuk cara mengumpulkan data guna mencari command battery yang
      // benar (capture traffic app TT BOT resmi).
      this.batteryChar = null;
      this.emitBatteryLevel(null);
    }
  }

  private emitBatteryLevel(level: BatteryLevel) {
    this.batteryListeners.forEach((cb) => cb(level));
  }

  async disconnect(): Promise<void> {
    if (this.tickInterval) window.clearInterval(this.tickInterval);
    if (this.batteryRefreshInterval) window.clearInterval(this.batteryRefreshInterval);
    this.notifyChar?.removeEventListener(
      'characteristicvaluechanged',
      this.handleNotify
    );
    this.device?.gatt?.disconnect();
    this.device = null;
    this.writeChar = null;
    this.notifyChar = null;
    this.batteryChar = null;
    this.repDetector.reset();
    this.lastSample = null;
    this.instantSpeedMps = 0;
    this.setState('disconnected');
  }

  /**
   * Frame dari device dibedakan lewat byte ke-2 (opcode-echo):
   * - 0x01 = telemetri sensor rutin (format 20 byte, sudah terverifikasi)
   * - opcode lain (0x02/0x06/0x0a/0x0c/0x23) = respons konfirmasi command,
   *   BELUM ada byte mapping terverifikasi untuk baca-balik nilai
   *   beban/mode/baterai aktual dari device (lihat README)
   */
  private handleNotify = (event: Event) => {
    const target = event.target as BluetoothRemoteGATTCharacteristic;
    const value = target.value;
    if (!value || value.byteLength < 3) return;

    const frameType = value.getUint8(2);
    if (frameType !== 0x01 || value.byteLength < 14) return;
    this.handleTelemetryFrame(value);
  };

  private handleTelemetryFrame(value: DataView) {
    const now = Date.now();
    const channel1 = value.getUint16(12, true);
    this.rawChannel = channel1;

    // Baterai TERVERIFIKASI ada di byte index 9 frame telemetri ini —
    // dicocokkan ke log traffic app TT BOT resmi + screenshot pembanding
    // (device A: byte[9]=76 = cocok 76% di layar TT BOT; device B:
    // byte[9]=82 = cocok 82%). Sudah otomatis realtime karena frame ini
    // memang terus-menerus dikirim device tanpa perlu command tambahan.
    if (value.byteLength > TELEMETRY_BATTERY_BYTE_INDEX) {
      const batteryPercent = value.getUint8(TELEMETRY_BATTERY_BYTE_INDEX);
      if (batteryPercent <= 100) {
        this.emitBatteryLevel(batteryPercent);
      }
    }

    if (this.lastSample) {
      const dt = (now - this.lastSample.time) / 1000;
      if (dt > 0) {
        const rawDelta = Math.abs(channel1 - this.lastSample.value);
        const movementDelta = rawDelta > SPEED_DEADBAND_CHANNEL_UNITS ? rawDelta : 0;
        const rawSpeed = (movementDelta * METERS_PER_CHANNEL_UNIT) / dt;
        this.instantSpeedMps =
          this.instantSpeedMps * (1 - SPEED_SMOOTHING) + rawSpeed * SPEED_SMOOTHING;
        if (this.instantSpeedMps < 0.01) this.instantSpeedMps = 0;
      }
    }
    this.lastSample = { value: channel1, time: now };

    if (this.sessionStart !== null && this.repDetector.feed(channel1)) {
      this.reps += 1;
    }

    this.emitLiveData();
  }

  private async sendCommand(opcode: number, params: number[] = []): Promise<void> {
    if (!this.writeChar) return;
    const command = buildCommand(opcode, params);
    await this.writeChar.writeValueWithoutResponse(command as BufferSource);
  }

  async setResistanceLevel(beban: number): Promise<void> {
    const rawValue = bebanToRawValue(beban);
    await this.sendCommand(BLE_OPCODES.SET_RESISTANCE, [0x02, 0x00, rawValue]);
  }

  async setMode(mode: number): Promise<void> {
    await this.sendCommand(BLE_OPCODES.SET_MODE, [0x01, mode]);
  }

  async startSession(): Promise<void> {
    this.reps = 0;
    this.repDetector.reset();
    this.lastSample = null;
    this.instantSpeedMps = 0;
    this.sessionStart = Date.now();

    await this.sendCommand(BLE_OPCODES.START_SESSION, [0x00]);

    this.tickInterval = window.setInterval(() => {
      if (this.lastSample && Date.now() - this.lastSample.time > SPEED_IDLE_TIMEOUT_MS) {
        this.instantSpeedMps = 0;
      }
      this.emitLiveData();
    }, 300);
  }

  /**
   * PENTING: opcode STOP_SESSION belum teridentifikasi dari log manapun.
   * Untuk sementara hanya menghentikan timer & deteksi reps lokal, TIDAK
   * mengirim command apapun ke device.
   */
  async stopSession(): Promise<LiveWorkoutData> {
    if (this.tickInterval) window.clearInterval(this.tickInterval);

    const elapsed = this.sessionStart
      ? Math.floor((Date.now() - this.sessionStart) / 1000)
      : 0;
    const finalData: LiveWorkoutData = {
      reps: this.reps,
      elapsedSeconds: elapsed,
      rawChannel: this.rawChannel,
      instantSpeedMps: this.instantSpeedMps,
      strokeChannel: this.repDetector.getStrokeChannel(),
    };

    this.sessionStart = null;
    this.reps = 0;
    this.repDetector.reset();
    this.emitLiveData();
    return finalData;
  }
}

export function createEmptyLiveData(): LiveWorkoutData {
  return { ...emptyLiveData };
}
