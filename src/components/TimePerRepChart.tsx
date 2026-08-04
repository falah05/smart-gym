import type { TimePerRepPoint } from '../utils/repAnalysis';

interface TimePerRepChartProps {
  data: TimePerRepPoint[];
}

const WIDTH = 320;
const HEIGHT = 160;
const PADDING = { top: 16, right: 12, bottom: 24, left: 28 };

export function TimePerRepChart({ data }: TimePerRepChartProps) {
  if (data.length === 0) {
    return <p className="chart-empty">Belum ada data repetisi untuk sesi ini.</p>;
  }

  const innerWidth = WIDTH - PADDING.left - PADDING.right;
  const innerHeight = HEIGHT - PADDING.top - PADDING.bottom;
  const maxSeconds = Math.max(1, ...data.map((d) => d.seconds));

  const barGap = 2;
  const barWidth = Math.max(2, innerWidth / data.length - barGap);

  return (
    <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="chart-svg">
      {[0, 0.5, 1].map((frac) => (
        <line
          key={frac}
          x1={PADDING.left}
          x2={WIDTH - PADDING.right}
          y1={PADDING.top + innerHeight * (1 - frac)}
          y2={PADDING.top + innerHeight * (1 - frac)}
          className="chart-gridline"
        />
      ))}

      {data.map((d, i) => {
        const barHeight = (d.seconds / maxSeconds) * innerHeight;
        const x = PADDING.left + i * (barWidth + barGap);
        const y = PADDING.top + innerHeight - barHeight;
        return <rect key={i} x={x} y={y} width={barWidth} height={barHeight} className="chart-bar" />;
      })}

      <text x={PADDING.left} y={HEIGHT - 6} className="chart-axis-label">
        Rep 1
      </text>
      <text
        x={WIDTH - PADDING.right}
        y={HEIGHT - 6}
        textAnchor="end"
        className="chart-axis-label"
      >
        Rep {data[data.length - 1].repIndex}
      </text>

      <text x={2} y={PADDING.top + 4} className="chart-axis-label">
        {maxSeconds.toFixed(1)}s
      </text>
      <text x={2} y={PADDING.top + innerHeight} className="chart-axis-label">
        0s
      </text>
    </svg>
  );
}
