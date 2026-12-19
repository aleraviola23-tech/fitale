/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadsFor, nearestLoad, rigOf, snapKg, stepKg } from './plates.ts';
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
