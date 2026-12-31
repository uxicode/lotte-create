import assert from 'node:assert/strict';
import { test } from 'vitest';
import * as U from '../scripts/update-data.ts';
import data from '../src/data/draws.json';

const rec = (draw_no: number, date: string, numbers = [1, 2, 3, 4, 5, 6], bonus_no = 7) => ({ draw_no, date: date + 'T00:00:00Z', numbers, bonus_no });

test('keeps only draws in the period, sorted', () => {
  const r = U.selectDraws([rec(3, '2023-01-14', [6, 5, 4, 3, 2, 1]), rec(2, '2023-01-07'), rec(1, '2022-12-31')], '2023-01-01', '2023-01-14');
  assert.deepEqual(r, [[2, '2023-01-07', [1, 2, 3, 4, 5, 6], 7], [3, '2023-01-14', [1, 2, 3, 4, 5, 6], 7]]);
});
test('rejects corrupt data', () => {
  const run = (...r: U.SourceRecord[]) => () => U.selectDraws(r, '2023-01-01', '2024-01-01');
  assert.throws(run(), /데이터가 없/);
  assert.throws(run(rec(1, '2023-01-07', [1, 1, 3, 4, 5, 6])), /1회/);
  assert.throws(run(rec(1, '2023-01-07', [1, 2, 3, 4, 5, 46])), /1회/);
  assert.throws(run(rec(1, '2023-01-07', [1, 2, 3, 4, 5, 6], 6)), /1회/);
  assert.throws(run(rec(1, '2023-01-07'), rec(3, '2023-01-21')), /3회/);
  assert.throws(run(rec(1, '2023-01-07'), rec(2, '2023-01-15')), /2회/);
});
test('shipped data covers the requested period completely', () => {
  const d = data.draws;
  assert.equal(d[0][1], '2023-01-07');
  assert.equal(d[0][0], 1049);
  assert.ok(d.length >= 191);
  assert.deepEqual([d[190][0], d[190][1]], [1239, '2026-08-29']);
  assert.ok(data.tests.length >= 5);
});
