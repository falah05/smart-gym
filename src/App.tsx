import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './hooks/useAuth';
import { useBleManager } from './hooks/useBleManager';
import { AuthScreen } from './components/AuthScreen';
import { ControlTab } from './components/ControlTab';
import { MonitoringTab } from './components/MonitoringTab';
import { History } from './components/History';
import { SessionDetailPage } from './components/SessionDetailPage';
import { Icon } from './components/Icon';
import { StorageService } from './services/StorageService';
import { generateId } from './services/idGenerator';
import {  estimateCalories, resetStrokeDistance} from './constants/metricsConstants';
import { BEBAN_MIN } from './constants/bleConstants';
import type { AggregateMetrics, ExerciseMode, WorkoutSession } from './types/workout';
import { EXERCISE_MODE_MAP, buildSessionLabel } from './types/workout';
import './styles/app.css';

const METERS_PER_CHANNEL = 0.00614;
type Tab = 'monitoring' | 'control' | 'history';

export default function App() {
  const auth = useAuth();

  const [tab, setTab] = useState<Tab>('control');
  const [beban, setBeban] = useState(BEBAN_MIN);
  const [exerciseMode, setExerciseMode] = useState<ExerciseMode>('Hip');
  const [targetReps, setTargetReps] = useState(0);
  const [targetMinutes, setTargetMinutes] = useState(0);
  const [isWorkoutActive, setIsWorkoutActive] = useState(false);
  const [accumulatedWorkKg, setAccumulatedWorkKg] = useState(0);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [totalDistanceMeter,setTotalDistanceMeter] = useState(0);
  const [detailView, setDetailView] = useState<{
    date: number;
    month: number;
    year: number;
    sessions: WorkoutSession[];
  } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [autoFinishNotice, setAutoFinishNotice] = useState<string | null>(null);

  const deviceA = useBleManager();
  const deviceB = useBleManager();

  const isFinishingRef = useRef(false);
  const prevRepsARef = useRef(0);
  const prevRepsBRef = useRef(0);
  const workoutStartRef = useRef<number | null>(null);
  const repTimestampsRef = useRef<number[]>([]);

  const prevRepsAForDistanceRef = useRef(0);
  const prevRepsBForDistanceRef = useRef(0);

  const connectedA = deviceA.state === 'connected';
  const connectedB = deviceB.state === 'connected';
  const anyConnected = connectedA || connectedB;
  const connectedCount = (connectedA ? 1 : 0) + (connectedB ? 1 : 0);

  const refreshHistory = async () => {
    if (!auth.currentUser) return;
    setHistoryLoading(true);
    try {
      const data = await StorageService.loadHistory(auth.currentUser.id);
      setSessions(data);
    } catch (err) {
      console.error('Gagal memuat riwayat:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (auth.currentUser) refreshHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.currentUser?.id]);

  /** Catat 1 timestamp (ms sejak sesi mulai) per repetisi baru yang terdeteksi — dipakai untuk grafik detail History */
  const recordRepTimestamps = (delta: number) => {
    if (delta <= 0 || workoutStartRef.current === null) return;
    const now = Date.now() - workoutStartRef.current;
    for (let i = 0; i < delta; i++) repTimestampsRef.current.push(now);
  };

  // ---- Tracking kerja (beban x repetisi) INKREMENTAL — pakai beban yang
  // aktif PERSIS saat repetisi itu terjadi, bukan retroaktif ----
  useEffect(() => {
    if (!isWorkoutActive) return;
    const reps = connectedA ? deviceA.liveData.reps : prevRepsARef.current;
    const delta = reps - prevRepsARef.current;
    if (delta !== 0) {
      setAccumulatedWorkKg((prev) => Math.max(0, prev + delta * beban));
      recordRepTimestamps(delta);
      prevRepsARef.current = reps;
    }
    // Sengaja TIDAK menyertakan isWorkoutActive di sini — begitu flag ini
    // berubah false->true saat sesi baru mulai, efek ini bisa langsung
    // ke-trigger memakai deviceA.liveData.reps yang MASIH data basi dari
    // sesi sebelumnya (notifikasi BLE segar belum sempat masuk), bikin
    // fantom kalori/beban muncul di awal sesi baru. Cukup jalan saat
    // reps itu sendiri benar-benar berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceA.liveData.reps, connectedA, beban]);

  useEffect(() => {
    if (!isWorkoutActive) return;
    const reps = connectedB ? deviceB.liveData.reps : prevRepsBRef.current;
    const delta = reps - prevRepsBRef.current;
    if (delta !== 0) {
      setAccumulatedWorkKg((prev) => Math.max(0, prev + delta * beban));
      recordRepTimestamps(delta);
      prevRepsBRef.current = reps;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceB.liveData.reps, connectedB, beban]);

  useEffect(() => {
    if (!isWorkoutActive) return;

    const currentReps = deviceA.liveData.reps;

    const deltaRep = currentReps - prevRepsAForDistanceRef.current;

    if(deltaRep > 0){
      const channelDistance = deviceA.liveData.strokeChannel * METERS_PER_CHANNEL;
      setTotalDistanceMeter(prev => prev + channelDistance);
      prevRepsAForDistanceRef.current = currentReps;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[deviceA.liveData.reps]);

  useEffect(() => {
    if (!isWorkoutActive) return;

    const currentReps = deviceB.liveData.reps;

    const deltaRep = currentReps - prevRepsBForDistanceRef.current;

    if(deltaRep > 0){
      const channelDistance = deviceB.liveData.strokeChannel * METERS_PER_CHANNEL;
      setTotalDistanceMeter(prev => prev + channelDistance);
      prevRepsBForDistanceRef.current = currentReps;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[deviceB.liveData.reps]);

  const handleBebanChange = async (value: number) => {
    setBeban(value);
    if (connectedA) await deviceA.setResistanceLevel(value);
    if (connectedB) await deviceB.setResistanceLevel(value);
  };

  const handleExerciseModeChange = async (mode: ExerciseMode) => {
    setExerciseMode(mode);
    const rawMode = EXERCISE_MODE_MAP[mode];
    if (connectedA) await deviceA.setMode(rawMode);
    if (connectedB) await deviceB.setMode(rawMode);
  };

  const totalReps =
    (connectedA ? deviceA.liveData.reps : prevRepsARef.current) +
    (connectedB ? deviceB.liveData.reps : prevRepsBRef.current);
  // const totalLengthM = totalReps * STROKE_LENGTH_METERS;
  const totalLengthM = totalDistanceMeter;
  const caloriesBurned = estimateCalories(accumulatedWorkKg);
  const elapsedSeconds = Math.max(
    connectedA ? deviceA.liveData.elapsedSeconds : 0,
    connectedB ? deviceB.liveData.elapsedSeconds : 0
  );
  const speedMps =
    connectedCount > 0
      ? ((connectedA ? deviceA.liveData.instantSpeedMps : 0) +
          (connectedB ? deviceB.liveData.instantSpeedMps : 0)) /
        connectedCount
      : 0;

  // FIX: total beban aktif = beban_setting × jumlah device yang terhubung
  // (3kg di 2 device terhubung = 6kg, bukan 3kg mentah seperti sebelumnya)
  const totalBebanAktif = beban * connectedCount;

  const metrics: AggregateMetrics = useMemo(
    () => ({
      totalReps,
      caloriesBurned,
      speedMps,
      totalWeightKg: accumulatedWorkKg,
      totalLengthM,
      elapsedSeconds,
      totalBebanAktif,
    }),
    [totalReps, caloriesBurned, speedMps, accumulatedWorkKg, totalLengthM, elapsedSeconds, totalBebanAktif]
  );

  const handleStartWorkout = async () => {
    if (!anyConnected || isWorkoutActive) return;
    resetStrokeDistance();
    prevRepsAForDistanceRef.current = 0;
    prevRepsBForDistanceRef.current = 0;
    setTotalDistanceMeter(0);
    prevRepsARef.current = 0;
    prevRepsBRef.current = 0;
    repTimestampsRef.current = [];
    workoutStartRef.current = Date.now();
    setAccumulatedWorkKg(0);
    if (connectedA) await deviceA.beginWorkout();
    if (connectedB) await deviceB.beginWorkout();
    setIsWorkoutActive(true);
    setTab('monitoring');
  };

  const handleFinishWorkout = async (autoFinished: boolean) => {
    if (!isWorkoutActive || isFinishingRef.current || !auth.currentUser) return;
    isFinishingRef.current = true;

    try {
      const finalTotalReps = prevRepsARef.current + prevRepsBRef.current;
      const finalWorkKg = accumulatedWorkKg;
      const finalCalories = estimateCalories(finalWorkKg);
      const finalLengthM = totalDistanceMeter;
      const finalRepTimestamps = [...repTimestampsRef.current];
      const deviceNames: string[] = [];
      let maxElapsed = 0;

      if (connectedA) {
        deviceNames.push('Alat 1 (REALTEK-543D)');
        const finalA = await deviceA.finishWorkout();
        maxElapsed = Math.max(maxElapsed, finalA.elapsedSeconds);
      }
      if (connectedB) {
        deviceNames.push('Alat 2 (REALTEK-C904)');
        const finalB = await deviceB.finishWorkout();
        maxElapsed = Math.max(maxElapsed, finalB.elapsedSeconds);
      }

      // PAKAI ref yang sudah terbukti "disconnect-proof" (sama seperti yang
      // dipakai tracking kalori/beban), BUKAN totalReps hasil finishWorkout()
      // yang cuma dihitung kalau device kebetulan connectedA/B PERSIS di
      // momen tombol ini diklik. Kalau device sempat kedip disconnect saat
      // itu, repetisi yang sudah terkonfirmasi sebelumnya bisa hilang total
      // dari riwayat tersimpan tanpa ini.

      setIsWorkoutActive(false);
      prevRepsARef.current = 0;
      prevRepsBRef.current = 0;
      workoutStartRef.current = null;
      repTimestampsRef.current = [];
      setAccumulatedWorkKg(0);
      setSaveError(null);

      const now = new Date();
      const startTime = new Date(now.getTime() - maxElapsed * 1000);

      const session: WorkoutSession = {
        id: generateId(),
        userId: auth.currentUser.id,
        startTime: startTime.toISOString(),
        endTime: now.toISOString(),
        totalReps: finalTotalReps,
        caloriesBurned: finalCalories,
        totalWeightKg: finalWorkKg,
        totalLengthM: finalLengthM,
        exerciseMode,
        autoFinished,
        deviceSummary: deviceNames.join(' + '),
        userName: auth.currentUser.fullName,
        userAge: auth.currentUser.age,
        label: buildSessionLabel(auth.currentUser.fullName, now),
        bebanSetting: beban,
        repTimestampsMs: finalRepTimestamps,
      };

      await StorageService.saveSession(session);
      await refreshHistory();

      if (autoFinished) {
        setAutoFinishNotice(
          `Target tercapai! Sesi "${session.label}" (${finalTotalReps} repetisi) tersimpan ke History.`
        );
        setTimeout(() => setAutoFinishNotice(null), 6000);
      }
    } catch (err) {
      console.error('Gagal menyimpan sesi ke riwayat:', err);
      setSaveError(
        err instanceof Error
          ? `Gagal menyimpan: ${err.message}`
          : 'Gagal menyimpan sesi. Cek console browser untuk detail.'
      );
    } finally {
      isFinishingRef.current = false;
    }
  };

  useEffect(() => {
    if (!isWorkoutActive || isFinishingRef.current) return;

    const repsTargetHit = targetReps > 0 && metrics.totalReps >= targetReps;
    const timeTargetHit =
      targetMinutes > 0 && metrics.elapsedSeconds >= targetMinutes * 60;

    if (repsTargetHit || timeTargetHit) {
      handleFinishWorkout(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metrics.totalReps, metrics.elapsedSeconds, targetReps, targetMinutes,]);

  const handleClearHistory = async () => {
    if (!auth.currentUser) return;
    await StorageService.clearHistory(auth.currentUser.id);
    await refreshHistory();
  };

  const handleOpenDetail = (
    date: number,
    month: number,
    year: number,
    daySessions: WorkoutSession[]
  ) => {
    setDetailView({ date, month, year, sessions: daySessions });
  };

  const handleCloseDetail = () => setDetailView(null);

  if (auth.loading) {
    return (
      <div className="app-loading">
        <Icon name="activity" /> Memuat...
      </div>
    );
  }

  if (!auth.currentUser) {
    return <AuthScreen onLogin={auth.login} onSignup={auth.signup} />;
  }

  // Halaman detail sesi — PENUH, menggantikan seluruh app shell (bukan
  // modal di atas History). Kembali ke History lewat tombol "Kembali".
  if (detailView) {
    return (
      <div className="app">
        <main className="app__content">
          <SessionDetailPage
            date={detailView.date}
            month={detailView.month}
            year={detailView.year}
            sessions={detailView.sessions}
            onBack={handleCloseDetail}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__title-row">
          <h1>
            <Icon name="activity" /> Smart Gym
          </h1>
          <div className="app__user-badge">
            <Icon name="person-circle" />
            <span>{auth.currentUser.fullName}</span>
            <button
              type="button"
              className="app__logout-btn"
              onClick={auth.logout}
              aria-label="Logout"
              title="Logout"
            >
              <Icon name="box-arrow-right" />
            </button>
          </div>
        </div>
        <nav className="app__tabs">
          <button
            className={tab === 'monitoring' ? 'tab tab--active' : 'tab'}
            onClick={() => setTab('monitoring')}
          >
            Monitoring
          </button>
          <button
            className={tab === 'control' ? 'tab tab--active' : 'tab'}
            onClick={() => setTab('control')}
          >
            Control
          </button>
          <button
            className={tab === 'history' ? 'tab tab--active' : 'tab'}
            onClick={() => setTab('history')}
          >
            History
          </button>
        </nav>
      </header>

      <main className="app__content">
        {autoFinishNotice && (
          <p className="app__auto-finish-notice">
            <Icon name="check-circle-fill" /> {autoFinishNotice}
          </p>
        )}
        {saveError && <p className="app__save-error">{saveError}</p>}

        {tab === 'monitoring' && (
          <MonitoringTab
            metrics={metrics}
            anyConnected={anyConnected}
            isWorkoutActive={isWorkoutActive}
            onFinishWorkout={() => handleFinishWorkout(false)}
          />
        )}

        {tab === 'control' && (
          <ControlTab
            anyConnected={anyConnected}
            connectedCount={connectedCount}
            beban={beban}
            onBebanChange={handleBebanChange}
            exerciseMode={exerciseMode}
            onExerciseModeChange={handleExerciseModeChange}
            targetReps={targetReps}
            onTargetRepsChange={setTargetReps}
            targetMinutes={targetMinutes}
            onTargetMinutesChange={setTargetMinutes}
            isWorkoutActive={isWorkoutActive}
            onStartWorkout={handleStartWorkout}
            deviceA={{
              label: 'Alat 1 (REALTEK-543D)',
              state: deviceA.state,
              isSupported: deviceA.isSupported,
              battery: deviceA.battery,
              liveData: deviceA.liveData,
              onScanAndConnect: deviceA.scanAndConnect,
              onDisconnect: deviceA.disconnect,
            }}
            deviceB={{
              label: 'Alat 2 (REALTEK-C904)',
              state: deviceB.state,
              isSupported: deviceB.isSupported,
              battery: deviceB.battery,
              liveData: deviceB.liveData,
              onScanAndConnect: deviceB.scanAndConnect,
              onDisconnect: deviceB.disconnect,
            }}
          />
        )}

        {tab === 'history' && (
          <History
            sessions={sessions}
            loading={historyLoading}
            onClear={handleClearHistory}
            onOpenDetail={handleOpenDetail}
          />
        )}
      </main>
    </div>
  );
}