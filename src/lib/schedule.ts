import type { AppData, CompletedSession, Schedule } from './types';

const DAY = 86_400_000;

export const DEFAULT_SCHEDULE: Schedule = { mode: 'week', cycle: [], weekly: [] };

export const scheduleOf = (data: Pick<AppData, 'schedule'>): Schedule => data.schedule ?? DEFAULT_SCHEDULE;

const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** Whole calendar days from a to b (DST-safe). */
export const daysBetween = (a: number, b: number) => Math.round((startOfDay(b) - startOfDay(a)) / DAY);

/** Monday 00:00 of the week containing t. */
function weekStart(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

export type DayPlan = { kind: 'workout'; workoutId: string; overdue?: boolean } | { kind: 'rest' } | { kind: 'none' };

/**
 * Where the cycle stands: the last cycle workout done and how many days ago.
 * Weekly workouts (legs) don't move the cycle.
 */
function cycleAnchor(s: Schedule, history: CompletedSession[], before: number) {
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i];
    if (h.date >= before) continue;
    const idx = s.cycle.indexOf(h.workoutId);
    if (idx >= 0) return { idx, date: h.date };
  }
  return null;
}

/**
 * Cycle plan for every day from `from` for `count` days, assuming the user follows it.
 * A workout that is due stays due (overdue) until it is done: nothing is skipped.
 */
export function projectCycle(s: Schedule, history: CompletedSession[], from: number, count: number): DayPlan[] {
  const n = s.cycle.length;
  const out: DayPlan[] = [];
  if (!n || !s.cycle.some((x) => x !== 'rest')) return Array.from({ length: count }, () => ({ kind: 'none' }));
  // a cycle workout already done on the first day counts as that day's plan
  const anchor = cycleAnchor(s, history, startOfDay(from) + DAY);
  // position = index of the last step "consumed"; day = the day it was consumed
  let pos = anchor ? anchor.idx : -1;
  let posDay = anchor ? startOfDay(anchor.date) : startOfDay(from) - DAY;
  let d0 = 0;
  if (anchor && posDay === startOfDay(from)) {
    out.push({ kind: 'workout', workoutId: s.cycle[anchor.idx] });
    d0 = 1;
  }
  for (let d = d0; d < count; d++) {
    const day = startOfDay(from) + d * DAY;
    // walk the rest steps after pos: each one takes a day
    let k = (pos + 1) % n;
    let rests = 0;
    while (s.cycle[k] === 'rest' && rests < n) {
      k = (k + 1) % n;
      rests++;
    }
    const gap = daysBetween(posDay, day); // days since the last consumed workout
    if (gap > rests) {
      out.push({ kind: 'workout', workoutId: s.cycle[k], overdue: gap > rests + 1 && d === 0 });
      pos = k;
      posDay = day;
    } else {
      out.push({ kind: 'rest' });
    }
  }
  return out;
}

/** The weekly workouts (legs) not done yet in the week of `now`. */
export function weeklyDue(s: Schedule, history: CompletedSession[], now: number): string[] {
  const from = weekStart(now);
  return s.weekly.filter((id) => !history.some((h) => h.workoutId === id && h.date >= from && h.date < from + 7 * DAY));
}

/** What to train on a given day (today or later), for both modes. */
export function planForDay(data: Pick<AppData, 'schedule' | 'plan' | 'history'>, day: number, today: number): DayPlan {
  const s = scheduleOf(data);
  if (s.mode === 'week') {
    const id = data.plan[new Date(day).getDay()];
    return id ? { kind: 'workout', workoutId: id } : { kind: 'rest' };
  }
  const offset = daysBetween(today, day);
  if (offset < 0) return { kind: 'none' };
  // sessions done today count as already consumed when projecting tomorrow onwards
  return projectCycle(s, data.history, today, offset + 1)[offset];
}

/** The next workout in the cycle (for "Prossimo: …"), ignoring rest days. */
export function nextCycleWorkout(data: Pick<AppData, 'schedule' | 'history'>, now: number): { workoutId: string; inDays: number } | null {
  const s = scheduleOf(data);
  if (s.mode !== 'cycle') return null;
  const days = projectCycle(s, data.history, now, s.cycle.length + 1);
  const i = days.findIndex((d) => d.kind === 'workout');
  return i >= 0 ? { workoutId: (days[i] as { workoutId: string }).workoutId, inDays: i } : null;
}
