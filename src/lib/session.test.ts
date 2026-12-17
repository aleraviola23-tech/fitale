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
} from './session.ts';
import type { CompletedSession } from './types.ts';

const legs = SEED_WORKOUTS.find((w) => w.id === 'legs')!;
const T0 = 1_000_000;

test('starts from the seed suggestion when there is no history', () => {
  const s = startSession(legs, [], T0);
  assert.equal(s.kg, 100);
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
  assert.equal(s.logs.squat.length, 4);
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
  assert.equal(next.kg, 105);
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
