import { useMemo, useState } from 'react';
import type { WorkoutSession } from '../types/workout';
import { sessionDurationSeconds } from '../types/workout';
import { HistoryMonthFilter } from './HistoryMonthFilter';
import { HistorySummary } from './HistorySummary';
import { HistoryCalendar } from './HistoryCalendar';
import { Icon } from './Icon';

interface HistoryProps {
  sessions: WorkoutSession[];
  loading: boolean;
  onClear: () => void;
  onOpenDetail: (date: number, month: number, year: number, sessions: WorkoutSession[]) => void;
}

export function History({ sessions, loading, onClear, onOpenDetail }: HistoryProps) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());

  const availableYears = useMemo(() => {
    const years = new Set<number>([now.getFullYear()]);
    for (const s of sessions) years.add(new Date(s.startTime).getFullYear());
    return Array.from(years).sort((a, b) => b - a);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions]);

  const sessionsInMonth = useMemo(
    () =>
      sessions.filter((s) => {
        const d = new Date(s.startTime);
        return d.getMonth() === month && d.getFullYear() === year;
      }),
    [sessions, month, year]
  );

  const summary = useMemo(() => {
    return sessionsInMonth.reduce(
      (acc, s) => ({
        totalWeightKg: acc.totalWeightKg + s.totalWeightKg,
        totalCalories: acc.totalCalories + s.caloriesBurned,
        totalReps: acc.totalReps + s.totalReps,
        totalDurationSeconds: acc.totalDurationSeconds + sessionDurationSeconds(s),
      }),
      { totalWeightKg: 0, totalCalories: 0, totalReps: 0, totalDurationSeconds: 0 }
    );
  }, [sessionsInMonth]);

  const handleSelectDate = (date: number) => {
    const daySessions = sessionsInMonth.filter(
      (s) => new Date(s.startTime).getDate() === date
    );
    if (daySessions.length > 0) onOpenDetail(date, month, year, daySessions);
  };

  if (loading) {
    return (
      <p className="history__empty">
        <Icon name="hourglass-split" /> Memuat riwayat...
      </p>
    );
  }

  return (
    <div className="history">
      <HistoryMonthFilter
        month={month}
        year={year}
        availableYears={availableYears}
        onMonthChange={setMonth}
        onYearChange={setYear}
      />

      <HistorySummary
        totalWeightKg={summary.totalWeightKg}
        totalCalories={summary.totalCalories}
        totalReps={summary.totalReps}
        totalDurationSeconds={summary.totalDurationSeconds}
      />

      {sessionsInMonth.length === 0 ? (
        <p className="history__empty">Belum ada riwayat latihan di bulan ini.</p>
      ) : (
        <HistoryCalendar
          month={month}
          year={year}
          sessionsInMonth={sessionsInMonth}
          onSelectDate={handleSelectDate}
        />
      )}

      {sessions.length > 0 && (
        <button className="btn-link btn-link--danger" onClick={onClear}>
          Hapus Semua Riwayat
        </button>
      )}
    </div>
  );
}
