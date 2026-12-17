export type Exercise = {
  id: string;
  name: string;
  equipment: string;
  muscles: string[];
  sets: number;
  /** Rep range shown as a target, e.g. "6-8". */
  reps: string;
  restSec: number;
  /** Starting weight suggestion used until the first session is logged. */
  startKg: number;
  startReps: number[];
  tips: string[];
  /** English name used to search the animation on ExerciseDB. */
  mediaQuery?: string;
  /** Direct GIF/image URL that overrides the ExerciseDB lookup. */
  mediaUrl?: string;
};

export type Workout = {
  id: string;
  name: string;
  short: string;
  focus: string;
  hue: string;
  exercises: Exercise[];
};

export type SetLog = { kg: number; reps: number };

export type ActiveSession = {
  workoutId: string;
  startedAt: number;
  /** Milliseconds spent paused so far (not counting the current pause). */
  pausedMs: number;
  pausedAt: number | null;
  exIndex: number;
  logs: Record<string, SetLog[]>;
  kg: number;
  reps: number;
  rest: { endsAt: number; total: number } | null;
};

export type CompletedSession = {
  id: string;
  workoutId: string;
  workoutName: string;
  date: number;
  durationSec: number;
  logs: Record<string, SetLog[]>;
};

/** weekday (0 = Sunday … 6 = Saturday) → workout id */
export type WeekPlan = Record<number, string | undefined>;

export type AppData = {
  version: 1;
  userName: string;
  workouts: Workout[];
  history: CompletedSession[];
  plan: WeekPlan;
  active: ActiveSession | null;
};
