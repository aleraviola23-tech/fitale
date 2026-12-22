/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bigFirstOf, loadsFor, movesOf, nearestLoad, planPlates, planSequence, rigOf, snapKg, stepFromStack, stepKg } from './plates.ts';
import { SEED_WORKOUTS } from './seed.ts';

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

test('powertec loads are symmetric and use only the plates owned', () => {
  const owned = [15.9, 11.3, 10, 10, 10, 10, 4.5, 2.3, 1.13];
  for (const l of loadsFor('powertec')) {
    assert.ok(Math.abs(2 * sum(l.perSide) - l.kg) < 0.06, `${l.kg}`);
    const left = [...owned];
    for (const p of l.perSide) {
      const i = left.indexOf(p);
      assert.ok(i >= 0, `plate ${p} not available for ${l.kg}`);
      left.splice(i, 1);
    }
  }
  assert.equal(loadsFor('powertec').at(-1)!.kg, 150.3);
});

test('rack loads go up 2 kg at a time (1 kg per side)', () => {
  const r = loadsFor('rack');
  assert.deepEqual(
    r.slice(0, 3).map((l) => l.kg),
    [2, 4, 6],
  );
  assert.deepEqual(nearestLoad('rack', 36)!.perSide, [10, 5, 2, 1]);
});

test('+ / − jump to the next buildable load', () => {
  assert.equal(stepKg('powertec', 80, 1, 2.5), 80.8);
  assert.equal(stepKg('powertec', 80, -1, 2.5), 79);
  assert.equal(stepKg('powertec', 82.5, 1, 2.5), 83.4); // old 82,5 counts as 82,6
  assert.equal(stepKg('powertec', 82.5, -1, 2.5), 81.3);
  assert.equal(stepKg('powertec', 2.3, -1, 2.5), 0);
  assert.equal(stepKg('rack', 30, 1, 2.5), 32);
  assert.equal(stepKg('none', 30, 1, 2.5), 32.5);
  assert.equal(snapKg('powertec', 50), 49.5);
  assert.equal(snapKg('none', 50), 50);
});

test('guesses the machine from the exercise', () => {
  const byId = Object.fromEntries(SEED_WORKOUTS.flatMap((w) => w.exercises).map((e) => [e.id, rigOf(e)]));
  assert.equal(byId.panca, 'powertec');
  assert.equal(byId.lat, 'powertec');
  assert.equal(byId.pulley, 'powertec');
  assert.equal(byId.scott, 'powertec');
  assert.equal(byId.pushdown, 'rack');
  assert.equal(byId.overhead, 'rack');
  assert.equal(byId.croci, 'rack');
  assert.equal(byId.dips, 'none');
  assert.equal(byId.squat, 'powertec');
  assert.equal(byId.sissy, 'none');
  assert.equal(rigOf({ name: 'Squat', equipment: '', muscles: ['Quadricipiti'] }), 'powertec');
  assert.equal(byId.stacco, 'rack'); // barbell takes the rack plates
  assert.equal(rigOf({ name: 'Curl', equipment: 'Manubri', muscles: ['Bicipiti'] }), 'rack');
  assert.equal(rigOf({ name: 'Dips', equipment: '', muscles: [], plates: 'rack' }), 'rack');
});

test('plate changes start from what is already loaded', () => {
  // from an empty bar: builds 82,6 without the awkward 15,9 plates
  const a = planPlates('powertec', 82.6, null)!;
  assert.ok(!a.stack.includes(15.9));
  assert.ok(Math.abs(2 * sum(a.stack) - 82.6) < 0.6);
  // a little heavier: keeps everything and adds on the outside
  // + from there: the next easy load (one more plate), not a full rebuild
  const up = stepFromStack('powertec', 82.6, 1, 2.5, a.stack);
  const b = planPlates('powertec', up, a.stack)!;
  assert.ok(movesOf(b) <= 2, JSON.stringify({ up, b }));
  assert.equal(b.keep, a.stack.length);
  const down = stepFromStack('powertec', 82.6, -1, 2.5, a.stack);
  assert.ok(down < 82.6 && movesOf(planPlates('powertec', down, a.stack)!) <= 3);
  // lighter: only outer plates come off
  const c = planPlates('powertec', 80, [10, 10, 10, 11.3])!;
  assert.deepEqual(c.stack.slice(0, c.keep), [10, 10, 10, 11.3].slice(0, c.keep));
  assert.ok(Math.abs(2 * sum(c.stack) - 80) < 0.6);
  // heavy loads still use the 15,9 when needed
  const d = planPlates('powertec', 150.3, null)!;
  assert.ok(d.stack.includes(15.9));
  // rack: 30 → 32 adds a single 1 kg per side
  const r = planPlates('rack', 32, [10, 5])!;
  assert.deepEqual(r.add, [1]);
  assert.deepEqual(r.remove, []);
  // the sequence chains set after set
  const seq = planSequence('powertec', [82.6, 82.6, 83.4]);
  assert.deepEqual(seq[1]!.add, []);
  assert.deepEqual(seq[1]!.remove, []);
});

test('rack prefers plates up to 5 kg and changes only the outer ones', () => {
  assert.deepEqual(planPlates('rack', 40, null)!.stack, [5, 5, 5, 5]);
  assert.ok(planPlates('rack', 50, null)!.stack.includes(10)); // 10 kg only when needed
  const a = planPlates('rack', 30, null)!;
  const up = stepFromStack('rack', 30, 1, 2, a.stack);
  const b = planPlates('rack', up, a.stack)!;
  assert.equal(b.keep, a.stack.length);
  assert.ok(movesOf(b) <= 2);
});

test('lat machine: the 15,9 kg plate goes on first', () => {
  const heavy = loadsFor('powertec').filter((l) => l.kg >= 32);
  const withBig = heavy.filter((l) => planPlates('powertec', l.kg, null, true)!.stack[0] === 15.9);
  assert.ok(withBig.length > heavy.length * 0.6, `${withBig.length}/${heavy.length}`);
  assert.ok(heavy.every((l) => planPlates('powertec', l.kg, null, true)));
  const a = planPlates('powertec', 60, null, true)!;
  const up = stepFromStack('powertec', 60, 1, 2.5, a.stack, true);
  assert.equal(planPlates('powertec', up, a.stack, true)!.stack[0], 15.9);
  assert.ok(bigFirstOf({ id: 'x', name: 'Lat machine' }) && !bigFirstOf({ id: 'p', name: 'Panca' }));
});
