import { useState } from 'react';
import type { BleConnectionState, BatteryLevel, LiveWorkoutData } from '../types/ble';
import { BatteryBadge } from './BatteryBadge';
import { Icon } from './Icon';

interface DeviceConnectCardProps {
  deviceLabel: string;
  state: BleConnectionState;
  isSupported: boolean;
  battery: BatteryLevel;
  liveData: LiveWorkoutData;
  locked: boolean;
  onScanAndConnect: () => Promise<{ success: boolean; error?: string }>;
  onDisconnect: () => void;
}

function formatElapsed(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function DeviceConnectCard({
  deviceLabel,
  state,
  isSupported,
  battery,
  liveData,
  locked,
  onScanAndConnect,
  onDisconnect,
}: DeviceConnectCardProps) {
  const [error, setError] = useState<string | null>(null);
  const connected = state === 'connected';
  const isScanning = state === 'scanning' || state === 'connecting';

  const handleConnect = async () => {
    setError(null);
    const result = await onScanAndConnect();
    if (!result.success && result.error) setError(result.error);
  };

  if (!isSupported) {
    return (
      <div className="device-card device-card--warning">
        <p>
          <Icon name="exclamation-triangle-fill" /> Browser ini tidak mendukung Web
          Bluetooth. Gunakan <strong>Chrome</strong>, <strong>Edge</strong>, atau
          bungkus aplikasi ini dengan <strong>Electron</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className={`device-card ${connected ? 'device-card--connected' : ''}`}>
      <div className="device-card__header">
        <div className="device-card__title">
          <span className={connected ? 'dot dot--online' : 'dot dot--offline'} />
          <strong>{deviceLabel}</strong>
        </div>
        {connected && <BatteryBadge level={battery} />}
      </div>

      {!connected ? (
        <>
          <button
            className="btn btn-primary btn-block"
            disabled={isScanning || locked}
            onClick={handleConnect}
          >
            <Icon name="bluetooth" />{' '}
            {isScanning ? 'Menghubungkan...' : 'Hubungkan Device'}
          </button>
          {error && <p className="device-card__error">{error}</p>}
        </>
      ) : (
        <>
          <div className="device-card__mini-stats">
            <div>
              <span className="device-card__mini-value">{liveData.reps}</span>
              <span className="device-card__mini-label">Repetisi</span>
            </div>
            <div>
              <span className="device-card__mini-value">
                {formatElapsed(liveData.elapsedSeconds)}
              </span>
              <span className="device-card__mini-label">Waktu</span>
            </div>
          </div>

          <p className="device-card__debug">
            <Icon name="activity" /> Sensor mentah: {liveData.rawChannel}{' '}
            <span className="device-card__debug-hint">
              (berubah saat ditarik? kalau tidak, cek koneksi/posisi alat)
            </span>
          </p>

          <button className="btn-link btn-link--danger" disabled={locked} onClick={onDisconnect}>
            <Icon name="bluetooth-slash" /> Putuskan Koneksi
          </button>
        </>
      )}
    </div>
  );
}
