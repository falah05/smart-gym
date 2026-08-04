import type { ExerciseMode } from '../types/workout';
import { EXERCISE_MODES } from '../types/workout';
import { Icon } from './Icon';

interface ExerciseModeControlProps {
  mode: ExerciseMode;
  onModeChange: (mode: ExerciseMode) => void;
  disabled: boolean;
}

/**
 * Sama seperti BebanControl — 1 kontrol ini mengirim SET_MODE ke SEMUA
 * device yang terhubung sekaligus, bukan terpisah per device.
 */
export function ExerciseModeControl({
  mode,
  onModeChange,
  disabled,
}: ExerciseModeControlProps) {
  return (
    <div className="exercise-mode-control">
      <div className="exercise-mode-control__header">
        <Icon name="person-arms-up" /> Jenis Latihan
      </div>
      <div className="chip-group">
        {EXERCISE_MODES.map((m) => (
          <button
            key={m}
            className={`chip ${mode === m ? 'chip--selected' : ''}`}
            disabled={disabled}
            onClick={() => onModeChange(m)}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
