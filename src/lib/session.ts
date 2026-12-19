import { rigOf, snapKg, stepKg } from './plates.ts';
import type { ActiveSession, AppData, Bump, CompletedSession, Exercise, PR, SetLog, Workout } from './types';

/** Last logged sets for an exercise, newest session first. */
export function lastSetsFor(history: CompletedSession[], exerciseId: string): SetLog[] | null {
  for (let i = history.length - 1; i >= 0; i--) {
    const sets = history[i].logs[exerciseId];
    if (sets && sets.length) return sets;
  }
  return null;
}

/** The last finished workout that included this exercise: when, and the sets done. */
export function lastSessionFor(history: CompletedSession[], exerciseId: string): { date: number; sets: SetLog[] } | null {
  let best: CompletedSession | null = null;
  for (const h of history) if (h.logs[exerciseId]?.length && (!best || h.date > best.date)) best = h;
  return best ? { date: best.date, sets: best.logs[exerciseId] } : null;
}

/** What the user did last time (or the starting suggestion). */
export function previousFor(history: CompletedSession[], ex: Exercise): SetLog[] {
  const last = lastSetsFor(history, ex.id);
  if (last) return last;
  return ex.startReps.map((reps) => ({ kg: ex.startKg, reps }));
}

/** "6-8" → {min: 6, max: 8}; "10" → {min: 10, max: 10}. */
export function parseRange(reps: string): { min: number; max: number } | null {
  const nums = (reps.match(/\d+/g) ?? []).map(Number).filter((n) => n > 0);
  if (!nums.length) return null;
  return { min: Math.min(...nums), max: Math.max(...nums) };
}

export const stepOf = (ex: Exercise) => (ex.kgStep && ex.kgStep > 0 ? ex.kgStep : 2.5);
const round1 = (n: number) => Math.round(n * 10) / 10;

export type PlanReason = 'start' | 'up' | 'same' | 'down';
/** Why: top = all sets at the top of the range · easy = sets felt easy · hard = a set at the limit · under = under the range. */
export type PlanWhy = 'top' | 'easy' | 'hard' | 'under';
export type Plan = { sets: SetLog[]; reason: PlanReason; kg: number; why?: PlanWhy };

function sessionsWith(history: CompletedSession[], exerciseId: string): SetLog[][] {
  return history.map((h) => h.logs[exerciseId]).filter((x): x is SetLog[] => !!x && x.length > 0);
}

/**
 * Double progression: when every planned set of last time reached the top of the
 * rep range (and none felt at the limit), add one increment and restart from the
 * bottom of the range. Two sessions in a row under the range → back off ~10%.
 */
export function planFor(history: CompletedSession[], ex: Exercise): Plan {
  const all = sessionsWith(history, ex.id);
  const last = all[all.length - 1];
  if (!last) {
    const sets = ex.startReps.map((reps) => ({ kg: ex.startKg, reps }));
    return { sets, reason: 'start', kg: ex.startKg };
  }
  const range = parseRange(ex.reps);
  const work = last.slice(0, ex.sets);
  const topKg = Math.max(...work.map((x) => x.kg));
  const step = stepOf(ex);
  const rig = rigOf(ex);
  const noHard = work.every((x) => x.feel !== 'hard');
  const upTo = () => {
    // next load you can actually build with the plates of this machine
    const kg = stepKg(rig, topKg, 1, step);
    return Array.from({ length: ex.sets }, () => ({ kg, reps: range ? range.min : (work[0]?.reps ?? 8) }));
  };
  if (work.length >= ex.sets && noHard) {
    const hitTop = !!range && work.every((x) => x.reps >= range.max && x.kg >= topKg);
    if (hitTop) {
      const sets = upTo();
      return { sets, reason: 'up', kg: sets[0].kg, why: 'top' };
    }
    // how the sets felt counts too: most of them easy (and none under the range) → go up
    const easy = work.filter((x) => x.feel === 'easy').length;
    const inRange = !range || work.every((x) => x.reps >= range.min);
    if (easy * 2 >= work.length && inRange && work.every((x) => x.kg >= topKg)) {
      const sets = upTo();
      return { sets, reason: 'up', kg: sets[0].kg, why: 'easy' };
    }
  }
  if (range && all.length >= 2) {
    const under = (sets: SetLog[]) => sets.slice(0, ex.sets).every((x) => x.reps < range.min);
    const prevTop = Math.max(...all[all.length - 2].map((x) => x.kg));
    if (under(last) && under(all[all.length - 2]) && prevTop >= topKg && topKg > 0) {
      const kg = rig === 'none' ? Math.max(0, round1(Math.round((topKg * 0.9) / step) * step)) : snapKg(rig, topKg * 0.9);
      return { sets: Array.from({ length: ex.sets }, () => ({ kg, reps: range.max })), reason: 'down', kg, why: 'under' };
    }
  }
  return { sets: last, reason: 'same', kg: topKg, why: noHard ? undefined : 'hard' };
}

/** What the next workout would suggest if today's sets were saved as they are now. */
export function nextTimeFor(history: CompletedSession[], ex: Exercise, today: SetLog[]): Plan | null {
  if (!today.length) return null;
  const now: CompletedSession = { id: 'now', workoutId: '', workoutName: '', date: Date.now(), durationSec: 0, logs: { [ex.id]: today } };
  return planFor([...history, now], ex);
}

function suggestion(history: CompletedSession[], ex: Exercise, setIndex: number): SetLog {
  const prev = planFor(history, ex).sets;
  const s = prev[Math.min(setIndex, prev.length - 1)] ?? { kg: ex.startKg, reps: 8 };
  // start from a weight you can actually build with the plates of this machine
  return { ...s, kg: snapKg(rigOf(ex), s.kg) };
}

/** Estimated one-rep max (Epley). */
export const e1rm = (s: SetLog) => (s.reps <= 1 ? s.kg : s.kg * (1 + s.reps / 30));

/** Best weight and best estimated max ever logged for an exercise. */
export function bestsFor(history: CompletedSession[], exerciseId: string, extra: SetLog[] = []) {
  const all = [...history.flatMap((h) => h.logs[exerciseId] ?? []), ...extra].filter((x) => x.kg > 0);
  return {
    kg: all.length ? Math.max(...all.map((x) => x.kg)) : 0,
    e1rm: all.length ? Math.max(...all.map(e1rm)) : 0,
    count: all.length,
  };
}

/** Did this set beat every set before it? Only counts once there is some history. */
export function detectPR(history: CompletedSession[], exerciseId: string, before: SetLog[], set: SetLog, now: number): PR | null {
  const b = bestsFor(history, exerciseId, before);
  if (!b.count || set.kg <= 0) return null;
  if (set.kg > b.kg) return { exerciseId, kind: 'kg', value: set.kg, at: now };
  const est = e1rm(set);
  if (est > b.e1rm + 0.05) return { exerciseId, kind: 'e1rm', value: round1(est), at: now };
  return null;
}

/** First set today heavier than last time's heaviest: time to celebrate (once per exercise). */
export function detectBump(history: CompletedSession[], exerciseId: string, before: SetLog[], set: SetLog, now: number): Bump | null {
  const last = lastSetsFor(history, exerciseId);
  if (!last) return null;
  const prevTop = Math.max(...last.map((x) => x.kg));
  const above = (kg: number) => kg > prevTop + 0.05;
  if (prevTop <= 0 || !above(set.kg) || before.some((x) => above(x.kg))) return null;
  return { exerciseId, from: prevTop, to: set.kg, at: now };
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
  const before = s.logs[ex.id] ?? [];
  const set = { kg: s.kg, reps: s.reps };
  const done = [...before, set];
  const logs = { ...s.logs, [ex.id]: done };
  const pr = detectPR(history, ex.id, before, set, now);
  const bump = detectBump(history, ex.id, before, set, now);
  const next: ActiveSession = {
    ...s,
    logs,
    rest: { endsAt: now + ex.restSec * 1000, total: ex.restSec },
    pr: pr ?? s.pr ?? null,
    bump: bump ?? s.bump ?? null,
  };
  // move on only when the planned sets are just finished (extra sets stay here)
  if (done.length === ex.sets && s.exIndex < w.exercises.length - 1) {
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

export function updateSet(s: ActiveSession, exerciseId: string, index: number, patch: Partial<SetLog>): ActiveSession {
  return {
    ...s,
    logs: { ...s.logs, [exerciseId]: (s.logs[exerciseId] ?? []).map((x, i) => (i === index ? { ...x, ...patch } : x)) },
  };
}

/** Put back a set removed by mistake (undo). */
export function insertSet(s: ActiveSession, exerciseId: string, index: number, set: SetLog): ActiveSession {
  const list = [...(s.logs[exerciseId] ?? [])];
  list.splice(Math.min(index, list.length), 0, set);
  return { ...s, logs: { ...s.logs, [exerciseId]: list } };
}

/** Sets still to do (planned sets not logged yet). */
export function remainingSets(s: ActiveSession, w: Workout): number {
  return w.exercises.reduce((a, e) => a + Math.max(0, e.sets - (s.logs[e.id]?.length ?? 0)), 0);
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
    logs: Object.fromEntries(Object.entries(s.logs).filter(([, v]) => v.length)),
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
  e1rm: number;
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
      e1rm: Math.round(Math.max(...sets.map(e1rm)) * 10) / 10,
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

/** Records beaten in a finished session, compared with everything before it. */
export function sessionPRs(history: CompletedSession[], session: CompletedSession) {
  const before = history.filter((h) => h.id !== session.id && h.date < session.date);
  const out: { exerciseId: string; kind: 'kg' | 'e1rm'; value: number }[] = [];
  for (const [id, sets] of Object.entries(session.logs)) {
    const b = bestsFor(before, id);
    if (!b.count || !sets.length) continue;
    const kg = Math.max(...sets.map((x) => x.kg));
    const est = Math.max(...sets.map(e1rm));
    if (kg > b.kg) out.push({ exerciseId: id, kind: 'kg', value: kg });
    else if (est > b.e1rm + 0.05) out.push({ exerciseId: id, kind: 'e1rm', value: Math.round(est * 10) / 10 });
  }
  return out;
}

/** Previous session of the same workout, for the "vs last time" comparison. */
export function previousSession(history: CompletedSession[], session: CompletedSession): CompletedSession | null {
  const prev = history.filter((h) => h.workoutId === session.workoutId && h.id !== session.id && h.date < session.date);
  return prev.length ? prev.reduce((a, b) => (b.date > a.date ? b : a)) : null;
}

/** Sets per muscle in [from, to): the first muscle counts 1, the others ½. */
export function muscleSets(data: Pick<AppData, 'history' | 'workouts'>, from: number, to: number) {
  const muscles = new Map<string, Exercise['muscles']>();
  for (const w of data.workouts) for (const e of w.exercises) muscles.set(e.id, e.muscles);
  const out: Record<string, number> = {};
  for (const h of data.history) {
    if (h.date < from || h.date >= to) continue;
    for (const [id, sets] of Object.entries(h.logs)) {
      const m = muscles.get(id);
      if (!m?.length) continue;
      m.forEach((name, i) => {
        out[name] = (out[name] ?? 0) + sets.length * (i === 0 ? 1 : 0.5);
      });
    }
  }
  return Object.entries(out)
    .map(([name, sets]) => ({ name, sets }))
    .sort((a, b) => b.sets - a.sets);
}
