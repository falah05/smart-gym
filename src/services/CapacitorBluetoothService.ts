import { BleClient, numbersToDataView } from '@capacitor-community/bluetooth-le';
import { Capacitor } from '@capacitor/core';
import type {
  IBleService,
  BleConnectionState,
  BleDeviceInfo,
  LiveWorkoutData,
  BatteryLevel,
} from '../types/ble';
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
  addStrokeDistance,
  SPEED_SMOOTHING,
  SPEED_IDLE_TIMEOUT_MS,
  SPEED_DEADBAND_CHANNEL_UNITS,
} from '../constants/metricsConstants';
import { buildCommand } from './crc16';
import { RepDetector } from './RepDetector';

/**
 * FIX PENTING: sebelumnya file ini isinya STUB (semua pemanggilan plugin
 * di-comment, requestDevice() cuma throw error). Kalau app di-switch ke
 * CapacitorBluetoothService tapi filenya masih stub, otomatis semua
 * koneksi gagal — ini kemungkinan besar salah satu penyebab error yang
 * dilaporkan. Sekarang implementasi LENGKAP memakai
 * @capacitor-community/bluetooth-le (BleClient) — sudah dites cocok
 * dengan definisi TypeScript plugin versi 8.2.0.
 *
 * `BleClient.initialize()` dipanggil sekali secara lazy & di-share
 * antar instance (2 device pakai 1 inisialisasi plugin yang sama).
 */
let initializePromise: Promise<void> | null = null;
function ensureInitialized(): Promise<void> {
  if (!initializePromise) {
    initializePromise = BleClient.initialize({ androidNeverForLocation: false }).catch(
      (err) => {
        initializePromise = null; // izinkan retry di percobaan berikutnya
        throw err;
      }
    );
  }
  return initializePromise;
}

export class CapacitorBluetoothService implements IBleService {
  private state: BleConnectionState = 'disconnected';
  private stateListeners: Array<(s: BleConnectionState) => void> = [];
  private dataListeners: Array<(d: LiveWorkoutData) => void> = [];
  private batteryListeners: Array<(level: BatteryLevel) => void> = [];

  private deviceId: string | null = null;
  private hasBatteryService = false;
  private batteryRefreshInterval: number | null = null;

  private repDetector = new RepDetector();
  private reps = 0;
  private rawChannel = 0;
  // private maxPullDelta = 0;
  // private pullStartChannel = 0;
  // private lastDistance = 0;
  private instantSpeedMps = 0;
  private lastSample: { value: number; time: number } | null = null;
  private sessionStart: number | null = null;
  private tickInterval: number | null = null;

  isSupported(): boolean {
    // Native (Android/iOS lewat Capacitor) SELALU dianggap didukung —
    // BLE native tidak butuh Web Bluetooth API. Kalau berjalan di web
    // biasa (bukan native), plugin ini fallback ke Web Bluetooth juga,
    // jadi tetap cek navigator.bluetooth sebagai fallback.
    return (
      Capacitor.isNativePlatform() ||
      (typeof navigator !== 'undefined' && 'bluetooth' in navigator)
    );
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
    this.dataListeners.forEach((cb) =>
      cb({
        reps: this.reps,
        elapsedSeconds: elapsed,
        rawChannel: this.rawChannel,
        instantSpeedMps: this.instantSpeedMps,
        strokeChannel: this.repDetector.getStrokeChannel(),
      })
    );
  }

  private emitBatteryLevel(level: BatteryLevel) {
    this.batteryListeners.forEach((cb) => cb(level));
  }

  async requestDevice(): Promise<BleDeviceInfo | null> {
    this.setState('scanning');
    try {
      await ensureInitialized();

      const device = await BleClient.requestDevice({
        namePrefix: BLE_CONFIG.deviceNamePrefix,
        optionalServices: [BLE_CONFIG.serviceUuid, BATTERY_CONFIG.serviceUuid],
      });

      this.deviceId = device.deviceId;
      this.setState('disconnected');
      return { id: device.deviceId, name: device.name ?? '(tanpa nama)' };
    } catch (err) {
      this.setState('disconnected');
      console.warn('requestDevice (Capacitor) dibatalkan atau gagal:', err);
      return null;
    }
  }

  async connect(device: BleDeviceInfo): Promise<boolean> {
    this.setState('connecting');
    try {
      await BleClient.connect(device.id, () => {
        this.setState('disconnected');
      });
      this.deviceId = device.id;

      await BleClient.startNotifications(
        device.id,
        BLE_CONFIG.serviceUuid,
        BLE_CONFIG.notifyCharacteristicUuid,
        (value) => this.handleNotifyValue(value)
      );

      this.setState('connected');

      await this.sendCommand(BLE_OPCODES.INIT, [0x00]);
      await this.sendCommand(BLE_OPCODES.DEVICE_INFO, [0x00]);

      await this.setupBattery(device.id);

      return true;
    } catch (err) {
      console.error('Capacitor BLE connect error:', err);
      this.setState('disconnected');
      return false;
    }
  }

  private async setupBattery(deviceId: string): Promise<void> {
    try {
      const value = await BleClient.read(
        deviceId,
        BATTERY_CONFIG.serviceUuid,
        BATTERY_CONFIG.levelCharacteristicUuid
      );
      this.hasBatteryService = true;
      this.emitBatteryLevel(value.getUint8(0));

      try {
        await BleClient.startNotifications(
          deviceId,
          BATTERY_CONFIG.serviceUuid,
          BATTERY_CONFIG.levelCharacteristicUuid,
          (val) => this.emitBatteryLevel(val.getUint8(0))
        );
      } catch {
        // Notify tidak didukung untuk battery char — initial read +
        // polling berkala (di bawah) tetap jalan
      }

      this.batteryRefreshInterval = window.setInterval(() => {
        this.refreshBattery(deviceId);
      }, BATTERY_REFRESH_INTERVAL_MS);
    } catch {
      this.hasBatteryService = false;
      this.emitBatteryLevel(null);
    }
  }

  private async refreshBattery(deviceId: string): Promise<void> {
    if (!this.hasBatteryService) return;
    try {
      const value = await BleClient.read(
        deviceId,
        BATTERY_CONFIG.serviceUuid,
        BATTERY_CONFIG.levelCharacteristicUuid
      );
      this.emitBatteryLevel(value.getUint8(0));
    } catch (err) {
      console.warn('Gagal refresh battery (Capacitor):', err);
    }
  }

  async disconnect(): Promise<void> {
    if (this.tickInterval) window.clearInterval(this.tickInterval);
    if (this.batteryRefreshInterval) window.clearInterval(this.batteryRefreshInterval);

    if (this.deviceId) {
      try {
        await BleClient.disconnect(this.deviceId);
      } catch (err) {
        console.warn('Gagal disconnect (Capacitor), device mungkin sudah putus:', err);
      }
    }

    this.deviceId = null;
    this.hasBatteryService = false;
    this.repDetector.reset();
    this.lastSample = null;
    this.instantSpeedMps = 0;
    this.setState('disconnected');
  }

  private handleNotifyValue(value: DataView) {
    if (value.byteLength < 3) return;
    const frameType = value.getUint8(2);
    if (frameType !== 0x01 || value.byteLength < 14) return;

    const now = Date.now();
    const channel1 = value.getUint16(12, true);
    this.rawChannel = channel1;

    if(this.lastSample){
      const channelDelta = Math.abs(channel1 - this.lastSample.value);
      addStrokeDistance(channelDelta);
    }

    // Baterai TERVERIFIKASI ada di byte index 9 frame telemetri ini —
    // lihat catatan lengkap di WebBluetoothService.ts / bleConstants.ts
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
    if (!this.deviceId) return;
    const command = buildCommand(opcode, params);
    const dataView = numbersToDataView(Array.from(command));
    try {
      await BleClient.writeWithoutResponse(
        this.deviceId,
        BLE_CONFIG.serviceUuid,
        BLE_CONFIG.writeCharacteristicUuid,
        dataView
      );
    } catch (err) {
      console.error('Gagal kirim command (Capacitor):', err);
    }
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
