import { SPEED_GAUGE_MAX_MPS } from '../constants/metricsConstants';

interface SpeedometerGaugeProps {
  speedMps: number;
}

const TOTAL_TICKS = 21;
const CENTER = 150;
const RADIUS_OUTER = 130;
const NEEDLE_LENGTH = 108;

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/**
 * Gauge kecepatan animasi — jarum diputar pakai CSS `transform: rotate()`
 * (bukan re-hitung koordinat SVG tiap render) supaya transisinya benar-benar
 * halus mengikuti CSS transition, bereaksi real-time terhadap perubahan
 * speedMps dari sensor.
 */
export function SpeedometerGauge({ speedMps }: SpeedometerGaugeProps) {
  const clamped = Math.max(0, Math.min(speedMps, SPEED_GAUGE_MAX_MPS));
  const ratio = clamped / SPEED_GAUGE_MAX_MPS;
  // Jarum dasar mengarah ke kiri (180°, mewakili 0 m/s). Rotasi 0-180°
  // menyapu jarum dari kiri ke kanan melewati atas, sesuai kecepatan.
  const needleRotation = ratio * 180;

  const ticks = Array.from({ length: TOTAL_TICKS }, (_, i) => {
    const angle = 180 + (i / (TOTAL_TICKS - 1)) * 180;
    const isMajor = i % 4 === 0;
    const innerR = isMajor ? RADIUS_OUTER - 22 : RADIUS_OUTER - 14;
    const p1 = polar(CENTER, CENTER, RADIUS_OUTER, angle);
    const p2 = polar(CENTER, CENTER, innerR, angle);
    return { key: i, p1, p2, isMajor };
  });

  const needleBaseTip = polar(CENTER, CENTER, NEEDLE_LENGTH, 180);

  return (
    <div className="speedometer">
      <svg viewBox="0 0 300 165" className="speedometer__svg">
        {ticks.map((t) => (
          <line
            key={t.key}
            x1={t.p1.x}
            y1={t.p1.y}
            x2={t.p2.x}
            y2={t.p2.y}
            strokeWidth={t.isMajor ? 4 : 2}
            className={
              t.isMajor ? 'speedometer__tick speedometer__tick--major' : 'speedometer__tick'
            }
          />
        ))}
        <g
          className="speedometer__needle"
          style={{
            transform: `rotate(${needleRotation}deg)`,
            transformOrigin: `${CENTER}px ${CENTER}px`,
          }}
        >
          <line
            x1={CENTER}
            y1={CENTER}
            x2={needleBaseTip.x}
            y2={needleBaseTip.y}
            strokeWidth={5}
            strokeLinecap="round"
          />
        </g>
        <circle cx={CENTER} cy={CENTER} r={9} className="speedometer__pivot" />
      </svg>

      <div className="speedometer__readout">
        <span className="speedometer__value">{clamped.toFixed(2)}</span>
        <span className="speedometer__label">Nilai Kecepatan (m/s)</span>
      </div>
    </div>
  );
}
