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
  /** Weight increment for the − / + buttons (default 2.5 kg). */
  kgStep?: number;
  /** Personal note shown during the workout (seat position, grip…). */
  note?: string;
  /** Which plates the machine takes; when missing it is guessed from name/equipment. */
  plates?: PlateRig;
};

/** powertec: big plates · rack: cable rack with small plates · none: plain increment. */
export type PlateRig = 'powertec' | 'rack' | 'none';

export type Workout = {
  id: string;
  name: string;
  short: string;
  focus: string;
  hue: string;
  exercises: Exercise[];
};

/** How the set felt: easy (3+ reps left), ok (1-2 left), hard (at or near failure). */
export type Feel = 'easy' | 'ok' | 'hard';

export type SetLog = { kg: number; reps: number; feel?: Feel };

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
  /** Last record set during this session, shown as a celebration banner. */
  pr?: PR | null;
  /** Last time the load went up vs the previous session, shown as a big celebration. */
  bump?: Bump | null;
};

export type Bump = { exerciseId: string; from: number; to: number; at: number };

export type PR = { exerciseId: string; kind: 'kg' | 'e1rm'; value: number; at: number };

export type CompletedSession = {
  id: string;
  workoutId: string;
  workoutName: string;
  date: number;
  durationSec: number;
  logs: Record<string, SetLog[]>;
  note?: string;
};

/** weekday (0 = Sunday … 6 = Saturday) → workout id */
export type WeekPlan = Record<number, string | undefined>;

/** 'rest' or a workout id. */
export type CycleStep = string;

export type Schedule = {
  /** cycle: repeat the steps in order regardless of weekday; week: fixed weekdays (plan). */
  mode: 'cycle' | 'week';
  cycle: CycleStep[];
  /** Workouts done once a week outside the cycle (e.g. legs). */
  weekly: string[];
};

export type BodyWeight = { date: number; kg: number };

export type AppData = {
  version: 1;
  userName: string;
  workouts: Workout[];
  history: CompletedSession[];
  plan: WeekPlan;
  active: ActiveSession | null;
  schedule?: Schedule;
  weeklyGoal?: number;
  keepAwake?: boolean;
  bodyweight?: BodyWeight[];
  /** 1 once rest times were set to the 3:00 / 2:30 rule (done once, at startup). */
  restRule?: 1;
  /** 1 once every exercise was set to 3 sets (done once, at startup). */
  setsRule?: 1;
};
