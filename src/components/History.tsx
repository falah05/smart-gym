import { useMemo, useState } from "react";
import type { WorkoutSession } from "../types/workout";
import { sessionDurationSeconds } from "../types/workout";
import { HistoryMonthFilter } from "./HistoryMonthFilter";
import { HistoryViewMode } from "./HistoryMonthFilter";
import { HistorySummary } from "./HistorySummary";
import { HistoryCalendar } from "./HistoryCalendar";
import { Icon } from "./Icon";
import { getWeeksInMonth, isIsoDateInRange } from "../utils/Weekutils";

interface HistoryProps{
  sessions: WorkoutSession[];
  loading: boolean;
  onClear: () => void;
  onOpenDetail: (date: number, month: number, year: number, sessions: WorkoutSession[]) => void;
}

export function History({ sessions, loading, onClear, onOpenDetail}: HistoryProps){
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth());
  const [year, setYear] = useState(now.getFullYear());
  const [viewMode, setViewMode] = useState<HistoryViewMode>('month');
  const [selectedWeekIndex, setSelectedWeekIndex] = useState(1);

  const availableYears = useMemo(() => {
    const years = new Set<number>([now.getFullYear()]);
    for (const s of sessions) years.add(new Date(s.startTime).getFullYear());
    return Array.from(years).sort((a, b) => b -a)
  }, [sessions]);

  const weeks = useMemo(() => getWeeksInMonth(year, month), [year, month]);

  const handleMontChange = (m: number) => {
    setMonth(m);
    setSelectedWeekIndex(1);
  };
  const handleYearChange = (y: number) => {
    setYear(y);
    setSelectedWeekIndex(1);
  };

  const sessionsInMonth = useMemo(
    () => sessions.filter((s) => {
      const d = new Date(s.startTime);
      return d.getMonth() === month && d.getFullYear() === year;
    }), [sessions, month, year]
  );

  const activeWeekRange = useMemo(
    () => weeks.find((w) => w.index === selectedWeekIndex) ?? weeks[0],
    [weeks, selectedWeekIndex]
  );

  const sessionsInView = useMemo(() => {
    if (viewMode === 'month' || !activeWeekRange) return sessionsInMonth;
    return sessionsInMonth.filter((s) => isIsoDateInRange(s.startTime, activeWeekRange.start, activeWeekRange.end));
  }, [viewMode, sessionsInMonth, activeWeekRange]);

  const summary = useMemo(() => {
    const totals = sessionsInView.reduce(
      (acc, s) => ({
        totalCalories: acc.totalCalories + s.caloriesBurned,
        totalReps: acc.totalReps + s.totalReps,
        totalDurationSeconds: acc.totalDurationSeconds + sessionDurationSeconds(s),
      }),
      {totalCalories: 0, totalReps: 0, totalDurationSeconds: 0}
    );

    const personalBestBeban = sessionsInView.reduce(
      (best, s) => (s.totalReps > 0 && s.bebanSetting > best ? s.bebanSetting: best), 0
    )

    return { ...totals, personalBestBeban };
  }, [sessionsInView]);

  const handleSelectDate = (date: number) => {
    const daySessions = sessionsInView.filter(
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
        onMonthChange={handleMontChange}
        onYearChange={handleYearChange}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        weeks={weeks}
        selectedWeekIndex={selectedWeekIndex}
        onWeekChange={setSelectedWeekIndex}
      />

      <HistorySummary
        personalBestBeban={summary.personalBestBeban}
        totalCalories={summary.totalCalories}
        totalReps={summary.totalReps}
        totalDurationSeconds={summary.totalDurationSeconds}
      />

      {sessionsInView.length === 0 ? (
        <p className="history__empty">
          {viewMode === 'week' ? 'Belum ada riwayat latihan di minggu ini.' : 'Belum ada riwayat latihan di bulan ini.'}
        </p>
      ) : (
        <HistoryCalendar
          month={month}
          year={year}
          sessionsInMonth={sessionsInView}
          onSelectDate={handleSelectDate}
        />
      )}

      {sessions.length > 0 && (
        <button className="btn-link btn-link--danger" onClick={onClear}>
          Hapus Semua Riwayat
        </button>
      )}
    </div>
  )
}
