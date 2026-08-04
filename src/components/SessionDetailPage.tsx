import { useState } from 'react';
import type { WorkoutSession } from '../types/workout';
import { sessionDurationSeconds } from '../types/workout';
import { computeRepsPerMinute, computeTimePerRep } from '../utils/repAnalysis';
import { RepsPerMinuteChart } from './RepsPerMinuteChart';
import { TimePerRepChart } from './TimePerRepChart';
import { Icon } from './Icon';

interface SessionDetailPageProps {
  date: number;
  month: number;
  year: number;
  sessions: WorkoutSession[];
  onBack: () => void;
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso)
  );
}

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}m ${s}d`;
}

const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des',
];

/**
 * Halaman PENUH (bukan modal/overlay) untuk detail 1 tanggal latihan —
 * menutup halaman History, ada tombol back untuk kembali. Layout
 * mengikuti referensi: 6 kotak info dasar (grid, wrap ke 2-3 kolom di
 * mobile), lalu 2 grafik full-width bersusun ke bawah.
 */
export function SessionDetailPage({
  date,
  month,
  year,
  sessions,
  onBack,
}: SessionDetailPageProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const session = sessions[selectedIdx];

  const repsPerMinute = computeRepsPerMinute(session.repTimestampsMs);
  const timePerRep = computeTimePerRep(session.repTimestampsMs);

  return (
    <div className="session-detail-page">
      <header className="session-detail-page__header">
        <h2>
          {date} {MONTH_NAMES_SHORT[month]} {year}
        </h2>
        <button type="button" className="session-detail-page__back" onClick={onBack}>
          <Icon name="arrow-left" /> Kembali
        </button>
      </header>

      {sessions.length > 1 && (
        <div className="session-picker">
          {sessions.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`session-picker__item ${idx === selectedIdx ? 'session-picker__item--active' : ''}`}
              onClick={() => setSelectedIdx(idx)}
            >
              {formatTime(s.startTime)}
            </button>
          ))}
        </div>
      )}

      <div className="session-detail__info-grid">
        <div className="session-detail__info-item">
          <span>Total Tarikan</span>
          <strong>{session.totalReps}</strong>
        </div>
        <div className="session-detail__info-item">
          <span>Kalori Terbakar</span>
          <strong>{session.caloriesBurned.toFixed(1)} kkal</strong>
        </div>
        <div className="session-detail__info-item">
          <span>Durasi Waktu</span>
          <strong>{formatDuration(sessionDurationSeconds(session))}</strong>
        </div>
        <div className="session-detail__info-item">
          <span>Total Panjang Tarikan</span>
          <strong>{session.totalLengthM.toFixed(1)} m</strong>
        </div>
        <div className="session-detail__info-item">
          <span>Total Beban Ditarik</span>
          <strong>{session.totalWeightKg.toFixed(1)} kg</strong>
        </div>
        <div className="session-detail__info-item">
          <span>Beban Diset ke Alat</span>
          <strong>{session.bebanSetting} kg</strong>
        </div>
      </div>

      <div className="session-detail__chart-block">
        <h4>Repetisi per Menit</h4>
        <RepsPerMinuteChart data={repsPerMinute} />
      </div>

      <div className="session-detail__chart-block">
        <h4>Waktu per Repetisi</h4>
        <TimePerRepChart data={timePerRep} />
      </div>
    </div>
  );
}
