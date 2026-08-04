import { Icon } from './Icon';

interface TargetControlProps {
  targetReps: number;
  onTargetRepsChange: (value: number) => void;
  targetMinutes: number;
  onTargetMinutesChange: (value: number) => void;
  disabled: boolean;
}

/**
 * Target repetisi & waktu — kalau salah satu (atau keduanya) diisi > 0,
 * latihan otomatis dianggap selesai begitu target tercapai (lihat efek
 * di App.tsx). Isi 0 kalau tidak mau pakai target (selesaikan manual
 * lewat tombol "Selesai & Simpan ke Riwayat" di tab Monitoring).
 */
export function TargetControl({
  targetReps,
  onTargetRepsChange,
  targetMinutes,
  onTargetMinutesChange,
  disabled,
}: TargetControlProps) {
  return (
    <div className="target-control">
      <div className="target-control__header">
        <Icon name="bullseye" /> Target Otomatis
      </div>
      <p className="target-control__hint">
        Isi salah satu atau keduanya — latihan otomatis selesai begitu target
        tercapai. Isi 0 untuk mematikan.
      </p>
      <div className="target-control__fields">
        <label className="target-control__field">
          <span>
            <Icon name="arrow-repeat" /> Target Repetisi
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={targetReps}
            disabled={disabled}
            onChange={(e) => onTargetRepsChange(Math.max(0, Number(e.target.value)))}
            placeholder="0 = tanpa batas"
          />
        </label>
        <label className="target-control__field">
          <span>
            <Icon name="stopwatch" /> Target Waktu (menit)
          </span>
          <input
            type="number"
            min={0}
            step={0.5}
            value={targetMinutes}
            disabled={disabled}
            onChange={(e) =>
              onTargetMinutesChange(Math.max(0, Number(e.target.value)))
            }
            placeholder="0 = tanpa batas"
          />
        </label>
      </div>
    </div>
  );
}
