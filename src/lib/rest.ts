import type { AppData, Exercise } from './types';

const ARMS_RE = /bicip|tricip|bracci|avambracc/i;

/** Default rest: 2:30 for arms, 3:00 for chest, back and legs. */
export function defaultRestSec(ex: Pick<Exercise, 'muscles' | 'name'>, workoutName = ''): number {
  const primary = ex.muscles[0] ?? '';
  if (primary) return ARMS_RE.test(primary) ? 150 : 180;
  return ARMS_RE.test(`${workoutName} ${ex.name}`) ? 150 : 180;
}

/** Sets every exercise's rest to the default rule. Touches nothing else. */
export function applyRestDefaults(d: AppData): AppData {
  return {
    ...d,
    workouts: d.workouts.map((w) => ({
      ...w,
      exercises: w.exercises.map((e) => ({ ...e, restSec: defaultRestSec(e, w.name) })),
    })),
  };
}

/** Every exercise to 3 sets (the user always does 3). Only `sets` / `startReps` change. */
export function applyThreeSets(d: AppData): AppData {
  return {
    ...d,
    workouts: d.workouts.map((w) => ({
      ...w,
      exercises: w.exercises.map((e) => ({
        ...e,
        sets: 3,
        startReps: Array.from({ length: 3 }, (_, i) => e.startReps[i] ?? e.startReps[e.startReps.length - 1] ?? 10),
      })),
    })),
  };
}
