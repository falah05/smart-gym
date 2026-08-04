/**
 * Mengubah daftar timestamp repetisi (ms sejak sesi mulai) jadi data
 * untuk 2 grafik di halaman detail History.
 */

export interface RepsPerMinutePoint {
  minute: number; // menit ke-berapa (0 = menit pertama)
  reps: number;
}

export interface TimePerRepPoint {
  repIndex: number; // repetisi ke-berapa (1-based)
  seconds: number; // waktu yang dibutuhkan sampai repetisi ini terjadi
}

/** Sumbu X = waktu (menit), sumbu Y = jumlah repetisi di menit itu */
export function computeRepsPerMinute(repTimestampsMs: number[]): RepsPerMinutePoint[] {
  if (repTimestampsMs.length === 0) return [];

  const lastMinute = Math.floor(repTimestampsMs[repTimestampsMs.length - 1] / 60000);
  const counts = new Array(lastMinute + 1).fill(0);

  for (const t of repTimestampsMs) {
    const minuteIdx = Math.floor(t / 60000);
    counts[minuteIdx] += 1;
  }

  return counts.map((reps, minute) => ({ minute, reps }));
}

/** Sumbu X = repetisi ke-berapa, sumbu Y = detik yang dibutuhkan sejak repetisi sebelumnya */
export function computeTimePerRep(repTimestampsMs: number[]): TimePerRepPoint[] {
  if (repTimestampsMs.length === 0) return [];

  const points: TimePerRepPoint[] = [];
  let prev = 0;
  repTimestampsMs.forEach((t, i) => {
    points.push({ repIndex: i + 1, seconds: (t - prev) / 1000 });
    prev = t;
  });
  return points;
}
