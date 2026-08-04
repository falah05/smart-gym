import { BEBAN_MIN, BEBAN_MAX } from '../constants/bleConstants';
import { Icon } from './Icon';

interface BebanControlProps {
  beban: number;
  onBebanChange: (beban: number) => void;
  disabled: boolean;
  connectedCount: number;
}

/**
 * REVISI: 1 slider beban ini mengontrol SEMUA device yang sedang
 * terhubung sekaligus (bukan slider terpisah per device) — kalau 2
 * device terhubung, mengubah slider ini mengirim command SET_RESISTANCE
 * yang sama ke device A dan device B secara bersamaan.
 */
export function BebanControl({
  beban,
  onBebanChange,
  disabled,
  connectedCount,
}: BebanControlProps) {
  return (
    <div className="beban-control">
      <div className="beban-control__header">
        <span>
          <Icon name="sliders" /> Kontrol Beban
        </span>
        <strong>{beban} kg</strong>
      </div>
      <input
        type="range"
        min={BEBAN_MIN}
        max={BEBAN_MAX}
        value={beban}
        disabled={disabled}
        onChange={(e) => onBebanChange(Number(e.target.value))}
        className="slider"
      />
      <div className="beban-control__range">
        <span>{BEBAN_MIN} kg</span>
        <span>{BEBAN_MAX} kg</span>
      </div>
      {disabled ? (
        <p className="beban-control__hint">
          Hubungkan device dulu untuk mengatur beban.
        </p>
      ) : (
        <p className="beban-control__hint">
          Mengontrol {connectedCount} device yang terhubung sekaligus.
        </p>
      )}
    </div>
  );
}
