/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fmtClock, fmtNum } from './format.ts';

test('formats numbers the Italian way', () => {
  assert.equal(fmtNum(82.5), '82,5');
  assert.equal(fmtNum(12310), '12.310');
  assert.equal(fmtNum(100), '100');
  assert.equal(fmtNum(-2.5), '-2,5');
});

test('formats clocks', () => {
  assert.equal(fmtClock(75), '01:15');
  assert.equal(fmtClock(3725), '1:02:05');
});
