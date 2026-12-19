/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyRestDefaults, applyThreeSets, defaultRestSec } from './rest.ts';
import { seedData } from './seed.ts';
import type { AppData } from './types.ts';

test('rest rule: 2:30 arms, 3:00 everything else', () => {
  assert.equal(defaultRestSec({ name: 'Curl', muscles: ['Bicipiti'] }), 150);
  assert.equal(defaultRestSec({ name: 'Pushdown', muscles: ['Tricipiti'] }), 150);
  assert.equal(defaultRestSec({ name: 'Panca', muscles: ['Petto', 'Tricipiti'] }), 180);
  assert.equal(defaultRestSec({ name: 'Lat', muscles: ['Schiena', 'Bicipiti'] }), 180);
  assert.equal(defaultRestSec({ name: 'Squat', muscles: ['Quadricipiti'] }), 180);
  assert.equal(defaultRestSec({ name: '', muscles: [] }, 'Braccia'), 150);
});

test('applying the rule changes only rest times', () => {
  const d: AppData = seedData();
  const custom: AppData = {
    ...d,
    workouts: d.workouts.map((w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, restSec: 45, note: 'x' })) })),
    history: [{ id: '1', workoutId: 'arms', workoutName: 'Braccia', date: 1, durationSec: 60, logs: { scott: [{ kg: 30, reps: 8 }] } }],
  };
  const out = applyRestDefaults(custom);
  assert.deepEqual(out.history, custom.history);
  const strip = (x: AppData) => x.workouts.map((w) => ({ ...w, exercises: w.exercises.map(({ restSec: _r, ...e }) => e) }));
  assert.deepEqual(strip(out), strip(custom));
  const rest = Object.fromEntries(out.workouts.flatMap((w) => w.exercises).map((e) => [e.id, e.restSec]));
  assert.equal(rest.panca, 180);
  assert.equal(rest.lat, 180);
  assert.equal(rest.squat, 180);
  assert.equal(rest.pushdown, 150);
  assert.equal(rest.scott, 150);
});

test('three sets rule changes only sets / startReps', () => {
  const d = seedData();
  const four = {
    ...d,
    workouts: d.workouts.map((w) => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, sets: 4, startReps: [8, 8, 7, 6] })) })),
  };
  const out = applyThreeSets(four);
  for (const e of out.workouts.flatMap((w) => w.exercises)) {
    assert.equal(e.sets, 3);
    assert.deepEqual(e.startReps, [8, 8, 7]);
  }
  assert.deepEqual(out.history, four.history);
  assert.equal(out.workouts[0].exercises[0].restSec, four.workouts[0].exercises[0].restSec);
});
