import assert from 'node:assert/strict';
import { test } from 'vitest';
import * as L from '../src/lib/lotto.ts';

const valid = (g: number[]) => g.length === 6 && new Set(g).size === 6 &&
  g.every((n, i) => Number.isInteger(n) && n >= 1 && n <= 45 && (i === 0 || g[i - 1] < n));
const gen = (opts: L.GenerateOptions, seed = 1) => L.generate({ rng: L.seededRng(seed), ...opts });

test('spread mode is the default and never repeats a number across 5 games', () => {
  for (let s = 0; s < 200; s++) {
    const r = gen({ games: 5 }, s);
    assert.equal(r.games.length, 5);
    assert.ok(r.games.every(valid));
    assert.equal(new Set(r.games.flat()).size, 30);
    assert.equal(r.overlapped, false);
  }
});

test('spread mode picks every number about equally often', () => {
  const c: number[] = Array(46).fill(0), rng = L.seededRng(7), runs = 9000;
  for (let i = 0; i < runs; i++) for (const n of L.generate({ games: 1, rng }).games[0]) c[n]++;
  const e = runs * 6 / 45;
  const chi2 = c.slice(1).reduce((s, x) => s + (x - e) ** 2 / e, 0);
  assert.ok(chi2 < 80, `chi2=${chi2}`);
});

for (const mode of ['spread', 'random', 'weighted'] as const) {
  test(`${mode} mode honours every condition`, () => {
    const weights = Array.from({ length: 46 }, (_, i) => i);
    for (let s = 0; s < 30; s++) {
      const { games } = gen({ mode, games: 5, weights, fixed: [7], excluded: [1, 2, 45],
        sumMin: 110, sumMax: 160, oddMin: 2, oddMax: 4, noConsecutive: true }, s);
      for (const g of games) {
        const sum = g.reduce((a, b) => a + b), odd = g.filter((n) => n % 2).length;
        assert.ok(valid(g) && g.includes(7) && ![1, 2, 45].some((n) => g.includes(n)));
        assert.ok(sum >= 110 && sum <= 160 && odd >= 2 && odd <= 4);
        assert.ok(g.every((n, i) => i === 0 || n - g[i - 1] > 1));
      }
    }
  });
}

test('spread mode shares only the fixed numbers between games', () => {
  const r = gen({ games: 5, fixed: [3, 9] });
  const rest = r.games.flat().filter((n) => n !== 3 && n !== 9);
  assert.equal(new Set(rest).size, 20);
  assert.equal(r.overlapped, false);
});

test('spread mode reports overlap when too few numbers remain', () => {
  const excluded = Array.from({ length: 25 }, (_, i) => i + 1);
  const r = gen({ games: 5, excluded });
  assert.ok(r.games.every(valid));
  assert.equal(r.overlapped, true);
  const uses = Array.from({ length: 20 }, (_, i) => r.games.flat().filter((n) => n === i + 26).length);
  assert.ok(Math.max(...uses) - Math.min(...uses) <= 1);
});

test('games in one set are never identical', () => {
  const excluded = Array.from({ length: 38 }, (_, i) => i + 1);
  for (const mode of ['spread', 'random'] as const) {
    const { games } = gen({ mode, games: 5, excluded });
    assert.equal(new Set(games.map(String)).size, 5);
  }
});

test('weighted mode favours heavier numbers', () => {
  const weights: number[] = Array(46).fill(1); weights[10] = 20;
  const rng = L.seededRng(3); let hit = 0;
  for (let i = 0; i < 500; i++) if (L.generate({ mode: 'weighted', games: 1, weights, rng }).games[0].includes(10)) hit++;
  assert.ok(hit > 250, `hit=${hit}`);
});

test('rejects contradictory or unsatisfiable input', () => {
  assert.throws(() => gen({ games: 0 }), /게임 수/);
  assert.throws(() => gen({ games: 6 }), /게임 수/);
  assert.throws(() => gen({ fixed: [1, 2, 3, 4, 5, 6] }), /고정수/);
  assert.throws(() => gen({ fixed: [4], excluded: [4] }), /고정수.*제외수/);
  assert.throws(() => gen({ excluded: Array.from({ length: 40 }, (_, i) => i + 1) }), /제외수/);
  assert.throws(() => gen({ sumMin: 200, sumMax: 100 }), /합계/);
  assert.throws(() => gen({ oddMin: 5, oddMax: 2 }), /홀수/);
  assert.throws(() => gen({ sumMin: 21, sumMax: 21, noConsecutive: true }), /찾지 못/);
});

test('winning odds are exact', () => {
  assert.equal(L.countWinning([[1, 2, 3, 4, 5, 6]]), 194130);
  const five = [0, 1, 2, 3, 4].map((k) => [1, 2, 3, 4, 5, 6].map((n) => n + k * 6));
  assert.equal(L.countWinning(five), 966650); // 5*194130 - C(5,2)*20*20
  assert.equal(L.countWinning([five[0], five[0]]), 194130);
});

test('frequency counts numbers and ignores the bonus', () => {
  const f = L.frequency([[1, '2023-01-07', [1, 2, 3, 4, 5, 6], 7], [2, '2023-01-14', [1, 8, 9, 10, 11, 12], 7]]);
  assert.equal(f[1], 2); assert.equal(f[2], 1); assert.equal(f[7], 0);
});

test('analysis does not flag random draws but does flag a rigged machine', () => {
  const make = (pool: number[], seed: number): L.Draw[] => { const rng = L.seededRng(seed);
    return Array.from({ length: 190 }, (_, i) => [i + 1, '', L.sample(pool, 6, rng).sort((a, b) => a - b), 0]); };
  const all = Array.from({ length: 45 }, (_, i) => i + 1);
  const p = (d: L.Draw[]) => L.analyze(d, L.seededRng(9), 400).find((t) => t.key === 'freq')!.p;
  assert.ok(p(make(all, 5)) > 0.01);
  assert.ok(p(make(all.slice(0, 35), 5)) < 0.01);
});
