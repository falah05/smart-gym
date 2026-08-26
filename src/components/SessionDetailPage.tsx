import { useState } from "react";
import type { WorkoutSession } from "../types/workout";
import { sessionDurationSeconds } from "../types/workout";
import { computeRepsPerMinute, computeTimePerRep } from "../utils/repAnalysis";
import { TimePerRepChart } from "./TimePerRepChart";
import { Icon } from "./Icon";
import { RepsPerMinuteChart } from "./RepsPerMinuteChart";

interface SessionDetailPageProps {
  date: number;
  month: number;
  year: number;
  sessions: WorkoutSession[];
  onBack: () => void;
}

function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {hour: '2-digit', minute: '2-digit'}).format(
    new Date(iso)
  );
}

function formatDateDDMMYYYY(date: number, month: number, year: number): string {
  const dd = String(date).padStart(2, '0');
  const mm = String(month + 1).padStart(2, '0');
  return `${dd}/${mm}/${year}`;
}

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}m ${s}d`;
}

export function SessionDetailPage({date, month, year, sessions, onBack}: SessionDetailPageProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const session = sessions[selectedIdx];

  const repsPerMinute = computeRepsPerMinute(session.repTimestampsMs);
  const timePerRep = computeTimePerRep(session.repTimestampsMs);

  return (
    <div className="session-detail-page">
      <header className="session-detail-page__header">
        <h2>Latihan {formatDateDDMMYYYY(date, month, year)} ({session.bebanSetting} Kg)</h2>
        <button type="button" className="session-detail-page__back" onClick={onBack}>
          <Icon name="arrow-left" /> Kembali
        </button>
      </header>

      {sessions.length > 1 && (
        <div className="session-picker">
          {sessions.map((s, idx) => (
            <button key={s.id} type="button" className={`session-picker__item ${idx === selectedIdx ? 'session-picker__item--active': ''}`} onClick={() => setSelectedIdx(idx)}>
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
          <span>Beban Diset ke Alat</span>
          <strong>{session.bebanSetting} kg</strong>
        </div>
      </div>

      <div className="session-detail__chart-block">
        <h4>Repetisi Per Menit</h4>
        <RepsPerMinuteChart data={repsPerMinute} />
      </div>

      <div className="session-detail__chart-block">
        <h4>Waktu Per Repetisi</h4>
        <TimePerRepChart data={timePerRep} />
      </div>
    </div>
  )
}