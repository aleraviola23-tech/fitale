/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEED_WORKOUTS } from './seed.ts';
import {
  adjustRest,
  completeSet,
  elapsedSec,
  exerciseHistory,
  finishSession,
  previousFor,
  removeSet,
  restRemaining,
  selectExercise,
  startSession,
  togglePause,
  parseRange,
  planFor,
  detectPR,
  sessionPRs,
  nextTimeFor,
} from './session.ts';
import type { CompletedSession } from './types.ts';

const legs = SEED_WORKOUTS.find((w) => w.id === 'legs')!;
const T0 = 1_000_000;

test('starts from the seed suggestion when there is no history', () => {
  const s = startSession(legs, [], T0);
  assert.equal(s.kg, 100.8); // squat on the Powertec: closest load to 100 you can build
  assert.equal(s.reps, 8);
  assert.equal(s.exIndex, 0);
});

test('timer excludes paused time and rest is shifted by the pause', () => {
  let s = startSession(legs, [], T0);
  s = completeSet(s, legs, [], T0 + 10_000); // rest 180s
  assert.equal(restRemaining(s, T0 + 10_000), 180);
  s = togglePause(s, T0 + 20_000);
  assert.equal(elapsedSec(s, T0 + 80_000), 20);
  assert.equal(restRemaining(s, T0 + 80_000), 170);
  s = togglePause(s, T0 + 80_000);
  assert.equal(elapsedSec(s, T0 + 90_000), 30);
  assert.equal(restRemaining(s, T0 + 90_000), 160);
});

test('completing all sets moves to the next exercise', () => {
  let s = startSession(legs, [], T0);
  for (let i = 0; i < legs.exercises[0].sets; i++) s = completeSet(s, legs, [], T0 + i);
  assert.equal(s.logs.squat.length, 3);
  assert.equal(s.exIndex, 1);
  assert.equal(s.kg, 120); // deadlift start weight
});

test('rest can be adjusted but never below one second', () => {
  let s = startSession(legs, [], T0);
  s = completeSet(s, legs, [], T0);
  s = adjustRest(s, 15, T0);
  assert.equal(restRemaining(s, T0), 195);
  s = adjustRest(s, -1000, T0);
  assert.equal(restRemaining(s, T0), 1);
});

test('history drives next suggestion and progress points', () => {
  let s = startSession(legs, [], T0);
  s = { ...s, kg: 105, reps: 7 };
  s = completeSet(s, legs, [], T0);
  s = removeSet(completeSet(s, legs, [], T0), 'squat', 1);
  const done: CompletedSession = finishSession(s, legs, T0 + 600_000);
  assert.equal(done.durationSec, 600);
  assert.deepEqual(previousFor([done], legs.exercises[0]), [{ kg: 105, reps: 7 }]);
  const next = startSession(legs, [done], T0 + 1e9);
  assert.equal(next.kg, 104.9); // snapped to the Powertec plates
  const pts = exerciseHistory([done], 'squat');
  assert.equal(pts.length, 1);
  assert.equal(pts[0].kg, 105);
  assert.equal(pts[0].volume, 735);
});

test('selecting an exercise restores its last logged set', () => {
  let s = startSession(legs, [], T0);
  s = selectExercise(s, legs, [], 2);
  s = { ...s, kg: 12.5, reps: 14 };
  s = completeSet(s, legs, [], T0);
  s = selectExercise(s, legs, [], 0);
  s = selectExercise(s, legs, [], 2);
  assert.equal(s.kg, 12.5);
  assert.equal(s.reps, 14);
});

test('double progression: top of the range on every set adds one increment', () => {
  const ex = legs.exercises[0]; // squat 4 × 6-8 (range from seed)
  const r = parseRange(ex.reps)!;
  const sets = Array.from({ length: ex.sets }, () => ({ kg: 100, reps: r.max }));
  const h: CompletedSession = { id: '1', workoutId: 'legs', workoutName: 'Gambe', date: T0, durationSec: 60, logs: { [ex.id]: sets } };
  const p = planFor([h], ex);
  assert.equal(p.reason, 'up');
  // squat is on the Powertec: next load you can build with its plates
  assert.equal(p.kg, 101.3); // 100 counts as 100,8, then the next load
  assert.equal(p.sets[0].reps, r.min);
  // a set at the limit blocks the increase
  const hard = { ...h, logs: { [ex.id]: sets.map((x, i) => (i === 2 ? { ...x, feel: 'hard' as const } : x)) } };
  assert.equal(planFor([hard], ex).reason, 'same');
  // custom increment (machine without plates)
  assert.equal(planFor([h], { ...ex, plates: 'none', kgStep: 5 }).kg, 105);
  assert.equal(planFor([h], { ...ex, plates: 'none' }).kg, 102.5);
});

test('two sessions under the range suggest a ~10% back-off', () => {
  const ex = legs.exercises[0];
  const r = parseRange(ex.reps)!;
  const low = Array.from({ length: ex.sets }, () => ({ kg: 100, reps: r.min - 2 }));
  const mk = (id: string, date: number): CompletedSession => ({
    id,
    workoutId: 'legs',
    workoutName: 'Gambe',
    date,
    durationSec: 60,
    logs: { [ex.id]: low },
  });
  const p = planFor([mk('1', T0), mk('2', T0 + 1)], ex);
  assert.equal(p.reason, 'down');
  assert.equal(p.kg, 90.3);
  assert.equal(planFor([mk('1', T0), mk('2', T0 + 1)], { ...ex, plates: 'none' }).kg, 90);
});

test('records: heavier weight or better estimated max', () => {
  const h: CompletedSession = {
    id: '1',
    workoutId: 'legs',
    workoutName: 'Gambe',
    date: T0,
    durationSec: 60,
    logs: { squat: [{ kg: 100, reps: 5 }] },
  };
  assert.equal(detectPR([], 'squat', [], { kg: 200, reps: 1 }, T0), null); // no history yet
  assert.equal(detectPR([h], 'squat', [], { kg: 102.5, reps: 1 }, T0)?.kind, 'kg');
  assert.equal(detectPR([h], 'squat', [], { kg: 100, reps: 6 }, T0)?.kind, 'e1rm');
  assert.equal(detectPR([h], 'squat', [], { kg: 95, reps: 5 }, T0), null);
  let s = startSession(legs, [h], T0);
  s = { ...s, kg: 110, reps: 3 };
  s = completeSet(s, legs, [h], T0);
  assert.equal(s.pr?.kind, 'kg');
  const done = finishSession(s, legs, T0 + 1000);
  assert.equal(sessionPRs([h, done], { ...done, date: T0 + 1 }).length, 1);
});

test('extra sets stay on the same exercise', () => {
  let s = startSession(legs, [], T0);
  for (let i = 0; i < legs.exercises[0].sets; i++) s = completeSet(s, legs, [], T0 + i);
  s = selectExercise(s, legs, [], 0);
  s = completeSet(s, legs, [], T0 + 10);
  assert.equal(s.exIndex, 0);
  assert.equal(s.logs.squat.length, 4);
});

test('how the sets felt drives the next suggestion', () => {
  const ex = { ...legs.exercises[0], sets: 3, reps: '6-8' };
  const mk = (feel: 'easy' | 'ok' | 'hard', reps = 7): CompletedSession => ({
    id: '1',
    workoutId: 'legs',
    workoutName: 'Gambe',
    date: T0,
    durationSec: 60,
    logs: {
      [ex.id]: [
        { kg: 99, reps, feel },
        { kg: 99, reps, feel },
        { kg: 99, reps, feel: 'ok' },
      ],
    },
  });
  const easy = planFor([mk('easy')], ex);
  assert.equal(easy.reason, 'up');
  assert.equal(easy.why, 'easy');
  assert.equal(easy.kg, 100.8); // next Powertec load
  assert.equal(planFor([mk('ok')], ex).reason, 'same');
  const hard = planFor([mk('hard')], ex);
  assert.equal(hard.reason, 'same');
  assert.equal(hard.why, 'hard');
  // easy but under the rep range: stay
  assert.equal(planFor([mk('easy', 5)], ex).reason, 'same');
  // nextTimeFor uses today's sets
  assert.equal(nextTimeFor([], ex, mk('easy').logs[ex.id])!.reason, 'up');
});

test('celebrates the first set heavier than last time, once', () => {
  const ex = legs.exercises[0];
  const h: CompletedSession = {
    id: '1',
    workoutId: 'legs',
    workoutName: 'Gambe',
    date: T0,
    durationSec: 60,
    logs: { [ex.id]: [{ kg: 99, reps: 8 }] },
  };
  let s = { ...startSession(legs, [h], T0 + 1), kg: 99 };
  s = completeSet(s, legs, [h], T0 + 2);
  assert.equal(s.bump ?? null, null); // same load: nothing
  s = completeSet({ ...s, kg: 100.8 }, legs, [h], T0 + 3);
  assert.deepEqual(s.bump, { exerciseId: ex.id, from: 99, to: 100.8, at: T0 + 3 });
  const again = completeSet({ ...s, kg: 101.3 }, legs, [h], T0 + 4);
  assert.equal(again.bump!.at, T0 + 3); // only the first one
});
