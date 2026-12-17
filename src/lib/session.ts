import type { ActiveSession, AppData, CompletedSession, Exercise, SetLog, Workout } from './types';

/** Last logged sets for an exercise, newest session first. */
export function lastSetsFor(history: CompletedSession[], exerciseId: string): SetLog[] | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const sets = history[i].logs[exerciseId];
    if (sets && sets.length) return sets;
  }
  return null;
}

/** What the user did last time (or the starting suggestion). */
export function previousFor(history: CompletedSession[], ex: Exercise): SetLog[] {
  const last = lastSetsFor(history, ex.id);
  if (last) return last;
  return ex.startReps.map((reps) => ({ kg: ex.startKg, reps }));
}

function suggestion(history: CompletedSession[], ex: Exercise, setIndex: number): SetLog {
  const prev = previousFor(history, ex);
  return prev[Math.min(setIndex, prev.length - 1)] ?? { kg: ex.startKg, reps: 8 };
}

export function startSession(w: Workout, history: CompletedSession[], now: number): ActiveSession {
  const first = w.exercises[0];
  const s = first ? suggestion(history, first, 0) : { kg: 0, reps: 8 };
  return {
    workoutId: w.id,
    startedAt: now,
    pausedMs: 0,
    pausedAt: null,
    exIndex: 0,
    logs: {},
    kg: s.kg,
    reps: s.reps,
    rest: null,
  };
}

export function elapsedSec(s: ActiveSession, now: number): number {
  const pausedNow = s.pausedAt ? now - s.pausedAt : 0;
  return Math.max(0, Math.floor((now - s.startedAt - s.pausedMs - pausedNow) / 1000));
}

export function restRemaining(s: ActiveSession, now: number): number {
  if (!s.rest) return 0;
  const ref = s.pausedAt ?? now;
  return Math.max(0, Math.ceil((s.rest.endsAt - ref) / 1000));
}

export function togglePause(s: ActiveSession, now: number): ActiveSession {
  if (s.pausedAt) {
    const delta = now - s.pausedAt;
    return {
      ...s,
      pausedAt: null,
      pausedMs: s.pausedMs + delta,
      rest: s.rest ? { ...s.rest, endsAt: s.rest.endsAt + delta } : null,
    };
  }
  return { ...s, pausedAt: now };
}

export function selectExercise(s: ActiveSession, w: Workout, history: CompletedSession[], index: number): ActiveSession {
  const ex = w.exercises[index];
  if (!ex) return s;
  const done = s.logs[ex.id] ?? [];
  const last = done[done.length - 1];
  const sug = suggestion(history, ex, done.length);
  return { ...s, exIndex: index, rest: null, kg: last?.kg ?? sug.kg, reps: last?.reps ?? sug.reps };
}

export function completeSet(s: ActiveSession, w: Workout, history: CompletedSession[], now: number): ActiveSession {
  const ex = w.exercises[s.exIndex];
  if (!ex) return s;
  const done = [...(s.logs[ex.id] ?? []), { kg: s.kg, reps: s.reps }];
  const logs = { ...s.logs, [ex.id]: done };
  const next: ActiveSession = {
    ...s,
    logs,
    rest: { endsAt: now + ex.restSec * 1000, total: ex.restSec },
  };
  if (done.length >= ex.sets && s.exIndex < w.exercises.length - 1) {
    const nextEx = w.exercises[s.exIndex + 1];
    const sug = suggestion(history, nextEx, 0);
    return { ...next, exIndex: s.exIndex + 1, kg: sug.kg, reps: sug.reps };
  }
  if (done.length < ex.sets) {
    // keep the weight, suggest last time's reps for the next set
    const sug = suggestion(history, ex, done.length);
    return { ...next, reps: sug.reps };
  }
  return next;
}

export function removeSet(s: ActiveSession, exerciseId: string, index: number): ActiveSession {
  return {
    ...s,
    logs: { ...s.logs, [exerciseId]: (s.logs[exerciseId] ?? []).filter((_, i) => i !== index) },
  };
}

export function adjustRest(s: ActiveSession, deltaSec: number, now: number): ActiveSession {
  if (!s.rest) return s;
  const ref = s.pausedAt ?? now;
  const endsAt = Math.max(s.rest.endsAt + deltaSec * 1000, ref + 1000);
  return { ...s, rest: { endsAt, total: Math.max(s.rest.total + deltaSec, 1) } };
}

export function finishSession(s: ActiveSession, w: Workout, now: number): CompletedSession {
  return {
    id: `${now}`,
    workoutId: w.id,
    workoutName: w.name,
    date: s.startedAt,
    durationSec: elapsedSec(s, now),
    logs: s.logs,
  };
}

export const volumeOf = (sets: SetLog[]) => sets.reduce((a, x) => a + x.kg * x.reps, 0);

export function sessionTotals(logs: Record<string, SetLog[]>) {
  const all = Object.values(logs).flat();
  return { sets: all.length, volume: volumeOf(all) };
}

export type ExercisePoint = {
  date: number;
  kg: number;
  reps: number;
  volume: number;
  timeMin: number;
};

/** One point per session in which the exercise was performed (top set + totals). */
export function exerciseHistory(history: CompletedSession[], exerciseId: string): ExercisePoint[] {
  const pts: ExercisePoint[] = [];
  for (const h of history) {
    const sets = h.logs[exerciseId];
    if (!sets || !sets.length) continue;
    const top = sets.reduce((a, b) => (b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps) ? b : a));
    const totalSets = Object.values(h.logs).reduce((a, x) => a + x.length, 0) || 1;
    pts.push({
      date: h.date,
      kg: top.kg,
      reps: top.reps,
      volume: Math.round(volumeOf(sets)),
      // share of session time spent on this exercise
      timeMin: Math.max(1, Math.round(((h.durationSec / 60) * sets.length) / totalSets)),
    });
  }
  return pts;
}

/** Number of exercises whose best weight this month beats everything before it. */
export function prsThisMonth(data: Pick<AppData, 'history' | 'workouts'>, now: number): number {
  const d = new Date(now);
  const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  let count = 0;
  for (const w of data.workouts) {
    for (const ex of w.exercises) {
      const pts = exerciseHistory(data.history, ex.id);
      const before = pts.filter((p) => p.date < monthStart);
      const during = pts.filter((p) => p.date >= monthStart);
      if (!during.length || !before.length) continue;
      if (Math.max(...during.map((p) => p.kg)) > Math.max(...before.map((p) => p.kg))) count++;
    }
  }
  return count;
}

export function startOfWeek(now: number): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return d;
}

export function sameDay(a: number, b: number) {
  const x = new Date(a);
  const y = new Date(b);
  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
}

export const estimateMinutes = (w: Workout) => Math.round(w.exercises.reduce((a, e) => a + e.sets, 0) * 3.2);
