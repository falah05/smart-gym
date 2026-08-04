import type { AggregateMetrics } from '../types/workout';
import { MetricTile } from './MetricTile';
import { SpeedometerGauge } from './SpeedometerGauge';
import { Icon } from './Icon';

interface MonitoringTabProps {
  metrics: AggregateMetrics;
  anyConnected: boolean;
  isWorkoutActive: boolean;
  onFinishWorkout: () => void;
}

function formatElapsed(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60)
    .toString()
    .padStart(2, '0');
  const s = (totalSeconds % 60).toString().padStart(2, '0');
  return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
}

export function MonitoringTab({
  metrics,
  anyConnected,
  isWorkoutActive,
  onFinishWorkout,
}: MonitoringTabProps) {
  if (!anyConnected) {
    return (
      <div className="monitoring-tab monitoring-tab--empty">
        <p>
          <Icon name="broadcast" /> Belum ada device terhubung.
        </p>
        <p className="monitoring-tab__hint">
          Buka tab <strong>Control</strong> untuk menghubungkan device dulu.
        </p>
      </div>
    );
  }

  if (!isWorkoutActive) {
    return (
      <div className="monitoring-tab monitoring-tab--empty">
        <p>
          <Icon name="hourglass-split" /> Device terhubung, tapi latihan belum dimulai.
        </p>
        <p className="monitoring-tab__hint">
          Atur beban/mode/target di tab <strong>Control</strong>, lalu tekan{' '}
          <strong>Start Latihan</strong>.
        </p>
      </div>
    );
  }

  return (
    <div className="monitoring-tab">
      <SpeedometerGauge speedMps={metrics.speedMps} />

      <div className="monitoring-tab__grid">
        <MetricTile
          label="Total Tarikan"
          value={`${metrics.totalReps}`}
          iconName="arrow-repeat"
          accent="orange"
        />
        <MetricTile
          label="Kalori Terbakar"
          value={metrics.caloriesBurned.toFixed(1)}
          unit="kkal"
          iconName="fire"
          accent="orange"
        />
        <MetricTile
          label="Total Beban"
          value={`${metrics.totalBebanAktif}`}
          unit="kg"
          iconName="stack"
          accent="orange"
        />
        <MetricTile
          label="Total Panjang Tarikan"
          value={metrics.totalLengthM.toFixed(1)}
          unit="m"
          iconName="rulers"
          accent="orange"
        />
      </div>

      {/* Waktu berdiri sendiri di tengah, di atas tombol Selesai */}
      <div className="monitoring-tab__waktu">
        <MetricTile
          label="Waktu"
          value={formatElapsed(metrics.elapsedSeconds)}
          iconName="stopwatch"
          accent="cyan"
        />
      </div>

      <button className="btn btn-save btn-block" onClick={onFinishWorkout}>
        <Icon name="save2" /> Selesai & Simpan ke Riwayat
      </button>

      <p className="monitoring-tab__disclaimer">
        <Icon name="info-circle" /> Kalori, kecepatan & total panjang tarikan adalah{' '}
        <strong>estimasi</strong> berdasarkan deteksi repetisi + rumus fisika, belum
        berasal langsung dari sensor device (lihat README).
      </p>
    </div>
  );
}
