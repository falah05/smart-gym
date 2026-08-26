import type { WeekRange } from "../utils/Weekutils";

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export type HistoryViewMode = 'month' | 'week';

interface HistoryMonthFilterProps {
  month: number; // 0-11
  year: number;
  availableYears: number[];
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
  viewMode: HistoryViewMode;
  onViewModeChange: (mode: HistoryViewMode) => void;
  weeks: WeekRange[];
  selectedWeekIndex: number;
  onWeekChange: (weekIndex: number) => void;
}

export function HistoryMonthFilter({month, year, availableYears, onMonthChange, onYearChange, viewMode, onViewModeChange, weeks, selectedWeekIndex, onWeekChange}: HistoryMonthFilterProps){
  return (
    <div className="history-filter">
      <div className="history-filter__mode">
        <button type="button" className={`history-filter__mode-btn ${viewMode === 'month' ? 'history-filter__mode-btn--active' : ''}`} onClick={() => onViewModeChange('month')}>
          Bulanan
        </button>
        <button type="button" className={`history-filter__mode-btn ${viewMode === 'week' ? 'history-filter__mode-btn--active' : ''}`} onClick={() => onViewModeChange('week')}>
          Mingguan
        </button>
      </div>

      <div className="history-filter__row">
        <select className="history-filter__select" value={month} onChange={(e) => onMonthChange(Number(e.target.value))}>
          {MONTH_NAMES.map((name, idx) => (
            <option key={name} value={idx}>
              {name}
            </option>
          ))}
        </select>
        <select className="history-filter__select" value={year} onChange={(e) => onYearChange(Number(e.target.value))}>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {viewMode === 'week' && (
        <select className="history-filter__select history-filter__select--week" value={selectedWeekIndex} onChange={(e) => onWeekChange(Number(e.target.value))}>
          {weeks.map((w) => (
            <option key={w.index} value={w.index}>
              Minggu {w.index} ({w.label})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export {MONTH_NAMES};