import type { BleConnectionState, BatteryLevel, LiveWorkoutData } from '../types/ble';
import type { ExerciseMode } from '../types/workout';
import { DeviceConnectCard } from './DeviceConnectCard';
import { BebanControl } from './BebanControl';
import { ExerciseModeControl } from './ExerciseModeControl';
import { TargetControl } from './TargetControl';
import { Icon } from './Icon';

interface DeviceSlotProps {
  label: string;
  state: BleConnectionState;
  isSupported: boolean;
  battery: BatteryLevel;
  liveData: LiveWorkoutData;
  onScanAndConnect: () => Promise<{ success: boolean; error?: string }>;
  onDisconnect: () => void;
}

interface ControlTabProps {
  deviceA: DeviceSlotProps;
  deviceB: DeviceSlotProps;
  beban: number;
  onBebanChange: (beban: number) => void;
  exerciseMode: ExerciseMode;
  onExerciseModeChange: (mode: ExerciseMode) => void;
  targetReps: number;
  onTargetRepsChange: (value: number) => void;
  targetMinutes: number;
  onTargetMinutesChange: (value: number) => void;
  anyConnected: boolean;
  connectedCount: number;
  isWorkoutActive: boolean;
  onStartWorkout: () => void;
}

export function ControlTab({
  deviceA,
  deviceB,
  beban,
  onBebanChange,
  exerciseMode,
  onExerciseModeChange,
  targetReps,
  onTargetRepsChange,
  targetMinutes,
  onTargetMinutesChange,
  anyConnected,
  connectedCount,
  isWorkoutActive,
  onStartWorkout,
}: ControlTabProps) {
  return (
    <div className="control-tab">
      <p className="control-tab__info-banner">
        <Icon name="info-circle" /> Semua pengaturan pada tab Control (Jenis Latihan, Beban, dan Target Otomatis) berlaku untuk <strong>1x sesi latihan.</strong>{' '}Sesuaikan ulang ketika memulai latihan baru.
      </p>

      {isWorkoutActive && (
        <p className="control-tab__locked-banner">
          <Icon name="lock-fill" /> Latihan sedang berlangsung — semua kontrol
          dikunci. Selesaikan dulu di tab <strong>Monitoring</strong> untuk
          mengubah pengaturan lagi.
        </p>
      )}

      <div className="control-tab__devices">
        <DeviceConnectCard
          deviceLabel={deviceA.label}
          state={deviceA.state}
          isSupported={deviceA.isSupported}
          battery={deviceA.battery}
          liveData={deviceA.liveData}
          locked={isWorkoutActive}
          onScanAndConnect={deviceA.onScanAndConnect}
          onDisconnect={deviceA.onDisconnect}
        />

        <DeviceConnectCard
          deviceLabel={deviceB.label}
          state={deviceB.state}
          isSupported={deviceB.isSupported}
          battery={deviceB.battery}
          liveData={deviceB.liveData}
          locked={isWorkoutActive}
          onScanAndConnect={deviceB.onScanAndConnect}
          onDisconnect={deviceB.onDisconnect}
        />
      </div>

      <ExerciseModeControl
        mode={exerciseMode}
        onModeChange={onExerciseModeChange}
        disabled={!anyConnected || isWorkoutActive}
      />

      <BebanControl
        beban={beban}
        onBebanChange={onBebanChange}
        disabled={!anyConnected || isWorkoutActive}
        connectedCount={connectedCount}
      />

      <TargetControl
        targetReps={targetReps}
        onTargetRepsChange={onTargetRepsChange}
        targetMinutes={targetMinutes}
        onTargetMinutesChange={onTargetMinutesChange}
        disabled={isWorkoutActive}
      />

      <button
        className="btn btn-start btn-block"
        disabled={!anyConnected || isWorkoutActive}
        onClick={onStartWorkout}
      >
        <Icon name="play-fill" /> Start Latihan
      </button>
    </div>
  );
}
