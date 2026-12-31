import assert from 'node:assert/strict';
import { test } from 'vitest';
import data from '../src/data/draws.json';
import { draws } from '../src/data/index.ts';

const WEEK = 7 * 24 * 3600 * 1000;

test('shipped data covers the requested period completely', () => {
  assert.deepEqual([draws[0][0], draws[0][1]], [1049, '2023-01-07']);
  assert.ok(draws.length >= 208);
  assert.deepEqual([draws[190][0], draws[190][1]], [1239, '2026-08-29']);
  assert.ok(data.tests.length >= 5);
});
test('shipped data has no gaps or invalid numbers', () => {
  draws.forEach(([no, date, numbers, bonus], i) => {
    const all = [...numbers, bonus];
    assert.equal(numbers.length, 6, `${no}회`);
    assert.ok(new Set(all).size === 7 && all.every((n) => Number.isInteger(n) && n >= 1 && n <= 45), `${no}회`);
    assert.deepEqual(numbers, numbers.toSorted((a, b) => a - b), `${no}회`);
    if (i) {
      assert.equal(no, draws[i - 1][0] + 1);
      assert.equal(Date.parse(date) - Date.parse(draws[i - 1][1]), WEEK, `${no}회`);
    }
  });
});
