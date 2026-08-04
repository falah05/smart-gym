import { Icon } from "./Icon";

interface HistorySummaryProps {
  personalBestBeban: number;
  totalCalories: number;
  totalReps: number;
  totalDurationSeconds: number;
}

function formatDuration(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  if (h > 0) return `${h}j ${m}m`;
  return `${m} menit`;
}

export function HistorySummary({personalBestBeban, totalCalories, totalReps, totalDurationSeconds,}: HistorySummaryProps){
  return (
    <div className="history-summary">
      <div className="history-summary__item">
        <Icon name="trophy" />
        <div>
          <strong>{personalBestBeban > 0? `${personalBestBeban} kg`: '-'}</strong>
          <span>Personal Best</span>
        </div>
      </div>
      <div className="history-summary__item">
        <Icon name="fire" />
        <div>
          <strong>{totalCalories.toFixed(0)} kkal</strong>
          <span>Kalori Terbakar</span>
        </div>
      </div>
      <div className="history-summary__item">
        <Icon name="arrow-repeat" />
        <div>
          <strong>{totalReps}</strong>
          <span>Repetisi</span>
        </div>
      </div>
      <div className="history-summary__item">
        <Icon name="stopwatch" />
        <div>
          <strong>{formatDuration(totalDurationSeconds)}</strong>
          <span>Waktu Latihan</span>
        </div>
      </div>
    </div>
  );
}