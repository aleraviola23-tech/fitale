/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextCycleWorkout, planForDay, projectCycle, weeklyDue } from './schedule.ts';
import type { CompletedSession, Schedule } from './types.ts';

const S: Schedule = { mode: 'cycle', cycle: ['ps', 'rest', 'arms', 'rest'], weekly: ['legs'] };
const MON = new Date(2026, 11, 14, 18).getTime(); // Monday
const day = (n: number) => MON + n * 86_400_000;
const sess = (workoutId: string, date: number): CompletedSession => ({
  id: String(date),
  workoutId,
  workoutName: workoutId,
  date,
  durationSec: 60,
  logs: {},
});
const kinds = (p: ReturnType<typeof projectCycle>) => p.map((x) => (x.kind === 'workout' ? x.workoutId : x.kind));

test('cycle follows the steps after the last workout', () => {
  const h = [sess('ps', day(0))];
  assert.deepEqual(kinds(projectCycle(S, h, day(0), 6)), ['ps', 'rest', 'arms', 'rest', 'ps', 'rest']);
  assert.deepEqual(kinds(projectCycle(S, h, day(1), 3)), ['rest', 'arms', 'rest']);
});

test('a missed workout stays due instead of being skipped', () => {
  const h = [sess('ps', day(0))];
  const p = projectCycle(S, h, day(5), 2);
  assert.deepEqual(kinds(p), ['arms', 'rest']);
  assert.equal(p[0].kind === 'workout' && p[0].overdue, true);
});

test('weekly workouts do not move the cycle and are due once a week', () => {
  const h = [sess('ps', day(0)), sess('legs', day(1))];
  assert.deepEqual(kinds(projectCycle(S, h, day(2), 1)), ['arms']);
  assert.deepEqual(weeklyDue(S, h, day(3)), []);
  assert.deepEqual(weeklyDue(S, h, day(7)), ['legs']);
});

test('planForDay and next workout', () => {
  const data = { schedule: S, plan: {}, history: [sess('arms', day(0))] };
  assert.equal(planForDay(data, day(1), day(1)).kind, 'rest');
  assert.deepEqual(nextCycleWorkout(data, day(1)), { workoutId: 'ps', inDays: 1 });
  assert.equal(planForDay(data, day(-1), day(1)).kind, 'none');
  const week = { schedule: { ...S, mode: 'week' as const }, plan: { 1: 'ps' }, history: [] };
  assert.deepEqual(planForDay(week, day(0), day(0)), { kind: 'workout', workoutId: 'ps' });
});
