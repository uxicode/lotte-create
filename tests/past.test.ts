import assert from 'node:assert/strict';
import { test } from 'vitest';
import { draws } from '../src/data/index.ts';
import { copyText, createReplay, drawable, findRounds } from '../src/lib/draw.ts';
import { BALL_RADIUS } from '../src/scene/physics.ts';
import { createPath, slotPosition } from '../src/scene/buildMachine.ts';

const numbersOf = (query: string) => findRounds(draws, query).map((d) => d[0]);

test('lists every round, newest first, when nothing is typed', () => {
  const found = numbersOf(' ');
  assert.equal(found.length, draws.length);
  assert.equal(found[0], draws[draws.length - 1][0]);
  assert.equal(found[found.length - 1], 1049);
});
test('finds rounds by number or date', () => {
  assert.deepEqual(numbersOf('1239'), [1239]);
  assert.deepEqual(numbersOf('1239회'), [1239]);
  const january = [1052, 1051, 1050, 1049];
  for (const query of ['2023-01', '2023.1', '2023년 1월']) assert.deepEqual(numbersOf(query), january, query);
  assert.deepEqual(numbersOf('2023. 1. 7.'), [1049]);
  assert.equal(numbersOf('2023').length, 52);
  assert.deepEqual(numbersOf('9999'), []);
  assert.deepEqual(numbersOf('없음'), []);
});
test('replay carries the recorded numbers and is new each time, so the machine reloads', () => {
  const round = draws[0], replay = createReplay(round);
  assert.deepEqual(replay.games, [round[2]]);
  assert.equal(replay.round, round);
  assert.notEqual(replay.games, createReplay(round).games);
});
test('bonus ball only comes out after the six winning numbers', () => {
  const game = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(drawable(game, [3], 7), [1, 2, 4, 5, 6]);
  assert.deepEqual(drawable(game, game, 7), [7]);
  assert.deepEqual(drawable(game, game), []);
});
test('copies generated games and past rounds as text', () => {
  assert.equal(copyText({ games: [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]], odds: { actual: 0, random: 0 }, note: '' }),
    'A: 1, 2, 3, 4, 5, 6\nB: 7, 8, 9, 10, 11, 12');
  assert.equal(copyText(createReplay([1239, '2026-08-29', [1, 2, 3, 4, 5, 6], 7])), '1239회(2026.08.29): 1, 2, 3, 4, 5, 6 + 보너스 7');
});
test('seven balls fit on the tray without touching, bonus set apart', () => {
  const x = Array.from({ length: 7 }, (_, i) => slotPosition(i, 7).x);
  const gaps = x.slice(1).map((v, i) => v - x[i]);
  assert.ok(gaps.every((g) => g > BALL_RADIUS * 2), String(gaps));
  assert.ok(gaps[5] > gaps[0] + 0.1);
  assert.ok(x[0] >= slotPosition(0).x, '왼쪽 막대에 닿는다');
  assert.ok(x[6] + BALL_RADIUS < 2.2);
  assert.ok(createPath(6, 7).getPoint(1).distanceTo(slotPosition(6, 7)) < 1e-6);
});
