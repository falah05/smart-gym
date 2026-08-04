import type { WorkoutSession } from '../types/workout';

const WEEKDAY_LABELS = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB', 'MIN'];

interface DayCell {
  date: number; // tanggal 1-31
  inCurrentMonth: boolean;
  sessions: WorkoutSession[];
  totalCalories: number;
}

interface HistoryCalendarProps {
  month: number; // 0-11
  year: number;
  sessionsInMonth: WorkoutSession[];
  onSelectDate: (date: number) => void;
}

function buildCalendarGrid(month: number, year: number, sessions: WorkoutSession[]): DayCell[] {
  const firstDayOfMonth = new Date(year, month, 1);
  // getDay(): 0=Minggu..6=Sabtu. Kita mau grid mulai dari Senin.
  const jsWeekday = firstDayOfMonth.getDay();
  const leadingEmptyDays = jsWeekday === 0 ? 6 : jsWeekday - 1;

  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const sessionsByDate = new Map<number, WorkoutSession[]>();
  for (const s of sessions) {
    const d = new Date(s.startTime);
    if (d.getMonth() === month && d.getFullYear() === year) {
      const dateNum = d.getDate();
      const list = sessionsByDate.get(dateNum) ?? [];
      list.push(s);
      sessionsByDate.set(dateNum, list);
    }
  }

  const cells: DayCell[] = [];

  const daysInPrevMonth = new Date(year, month, 0).getDate();
  for (let i = 0; i < leadingEmptyDays; i++) {
    cells.push({
      date: daysInPrevMonth - leadingEmptyDays + i + 1,
      inCurrentMonth: false,
      sessions: [],
      totalCalories: 0,
    });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const daySessions = sessionsByDate.get(d) ?? [];
    cells.push({
      date: d,
      inCurrentMonth: true,
      sessions: daySessions,
      totalCalories: daySessions.reduce((sum, s) => sum + s.caloriesBurned, 0),
    });
  }

  let nextDate = 1;
  while (cells.length % 7 !== 0) {
    cells.push({
      date: nextDate++,
      inCurrentMonth: false,
      sessions: [],
      totalCalories: 0,
    });
  }

  return cells;
}

export function HistoryCalendar({
  month,
  year,
  sessionsInMonth,
  onSelectDate,
}: HistoryCalendarProps) {
  const cells = buildCalendarGrid(month, year, sessionsInMonth);

  return (
    <div className="history-calendar">
      <div className="history-calendar__weekdays">
        {WEEKDAY_LABELS.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <div className="history-calendar__grid">
        {cells.map((cell, idx) => {
          const hasRecord = cell.inCurrentMonth && cell.sessions.length > 0;
          return (
            <button
              key={idx}
              type="button"
              className={`history-calendar__day ${
                cell.inCurrentMonth ? '' : 'history-calendar__day--muted'
              } ${hasRecord ? 'history-calendar__day--active' : ''}`}
              disabled={!hasRecord}
              onClick={() => hasRecord && onSelectDate(cell.date)}
            >
              <span className="history-calendar__date-num">{cell.date}</span>
              {hasRecord && (
                <span className="history-calendar__kcal-badge">
                  {Math.round(cell.totalCalories)} kcal
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
