// 로또 6/45 생성·확률·통계 로직. 화면과 무관한 순수 함수만 둔다.

export type Rng = () => number;
export type Mode = 'spread' | 'random' | 'weighted';
/** [회차, 날짜, 번호 6개(오름차순), 보너스] */
export type Draw = [no: number, date: string, numbers: number[], bonus: number];

export interface GenerateOptions {
  mode?: Mode;
  games?: number;
  fixed?: number[];
  excluded?: number[];
  sumMin?: number;
  sumMax?: number;
  oddMin?: number;
  oddMax?: number;
  noConsecutive?: boolean;
  /** weighted 모드에서 쓰는 번호별 가중치. 인덱스가 번호다. */
  weights?: number[];
  rng?: Rng;
}
type Config = Required<GenerateOptions>;

export interface GenerateResult {
  games: number[][];
  /** 고정수 외에 게임끼리 겹친 번호가 있는지 */
  overlapped: boolean;
}

export interface TestResult {
  key: string;
  label: string;
  actual: number;
  expected: number;
  p: number;
}

const MAX = 45, PICK = 6;
export const MAX_GAMES = 5;
export const TOTAL_COMBINATIONS = 8145060; // C(45, 6)
const TRIES_PER_GAME = 1500, RESTARTS = 20;
const NUMBERS = Array.from({ length: MAX }, (_, i) => i + 1);
const total = (a: number[]) => a.reduce((x, y) => x + y, 0);

// ---- 난수: 모두 [0, 1) 실수를 돌려주는 함수 ----
function cryptoRng(): number {
  const [a, b] = globalThis.crypto.getRandomValues(new Uint32Array(2));
  return ((a >>> 5) * 67108864 + (b >>> 6)) / 9007199254740992; // 53비트
}

export function seededRng(seed: number): Rng { // mulberry32: 테스트와 재현 가능한 시뮬레이션용
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sample(pool: number[], count: number, rng: Rng): number[] { // 균등 비복원 추출
  const a = pool.slice();
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(rng() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, count);
}

function weightedSample(pool: number[], count: number, weights: number[], rng: Rng): number[] {
  const a = pool.slice(), out: number[] = [];
  while (out.length < count) {
    let r = rng() * total(a.map((n) => weights[n])), i = 0;
    while (i < a.length - 1 && (r -= weights[a[i]]) >= 0) i++;
    out.push(a.splice(i, 1)[0]);
  }
  return out;
}

// 가장 적게 쓴 번호부터 채우고, 사용 횟수가 같으면 무작위로 고른다.
function leastUsedSample(pool: number[], count: number, used: number[], rng: Rng): number[] {
  return sample(pool, pool.length, rng).sort((a, b) => used[a] - used[b]).slice(0, count);
}

// ---- 생성 ----
function normalize(o: GenerateOptions): Config {
  const c: Config = { mode: 'spread', games: MAX_GAMES, fixed: [], excluded: [], sumMin: 21, sumMax: 255,
    oddMin: 0, oddMax: 6, noConsecutive: false, weights: Array(MAX + 1).fill(1), rng: cryptoRng, ...o };
  if (!Number.isInteger(c.games) || c.games < 1 || c.games > MAX_GAMES) throw new Error('게임 수는 1~5 사이여야 합니다.');
  if (c.fixed.length >= PICK) throw new Error('고정수는 최대 5개까지 고를 수 있습니다.');
  if (c.fixed.some((n) => c.excluded.includes(n))) throw new Error('고정수와 제외수에 같은 번호가 있습니다.');
  if (MAX - c.excluded.length < PICK) throw new Error('제외수가 너무 많습니다. 최소 6개 번호는 남겨 주세요.');
  if (!(c.sumMin <= c.sumMax)) throw new Error('합계의 최솟값이 최댓값보다 큽니다.');
  if (!(c.oddMin <= c.oddMax)) throw new Error('홀수 개수의 최솟값이 최댓값보다 큽니다.');
  return c;
}

function matches(game: number[], c: Config): boolean {
  const sum = total(game), odd = game.filter((n) => n % 2).length;
  return sum >= c.sumMin && sum <= c.sumMax && odd >= c.oddMin && odd <= c.oddMax &&
    !(c.noConsecutive && game.some((n, i) => i > 0 && n - game[i - 1] === 1));
}

export function generate(options: GenerateOptions = {}): GenerateResult {
  const c = normalize(options);
  const pool = NUMBERS.filter((n) => !c.fixed.includes(n) && !c.excluded.includes(n));
  const need = PICK - c.fixed.length;
  type Picker = (used: number[]) => number[];
  const draw: Record<Mode, Picker> = {
    spread: (used) => leastUsedSample(pool, need, used, c.rng),
    random: () => sample(pool, need, c.rng),
    weighted: () => weightedSample(pool, need, c.weights, c.rng),
  };

  const build = (pick: Picker): GenerateResult | null => {
    const games: number[][] = [], used: number[] = Array(MAX + 1).fill(0);
    while (games.length < c.games) {
      let found: number[] | null = null;
      for (let t = 0; t < TRIES_PER_GAME && !found; t++) {
        const g = c.fixed.concat(pick(used)).sort((a, b) => a - b);
        if (matches(g, c) && !games.some((x) => String(x) === String(g))) found = g;
      }
      if (!found) return null;
      games.push(found);
      for (const n of found) if (!c.fixed.includes(n)) used[n]++;
    }
    return { games, overlapped: used.some((n) => n > 1) };
  };

  for (let i = 0; i < RESTARTS; i++) {
    const result = build(draw[c.mode]);
    if (result) return result;
  }
  // 분산 배치가 조건과 충돌하면 겹침을 허용한다.
  const relaxed = c.mode === 'spread' && build(draw.random);
  if (relaxed) return relaxed;
  throw new Error('조건에 맞는 조합을 찾지 못했습니다. 조건을 조금 넓혀 주세요.');
}

// ---- 확률 ----
// 게임 중 하나라도 3개 이상 맞는(5등 이상) 당첨 조합 수를 전수 계산한다.
// 게임마다 4비트씩 맞은 개수를 누적하고, 5를 더해 8 이상(=3개 이상)인지 한 번에 본다.
export function countWinning(games: number[][]): number {
  const w = NUMBERS.map((n) => games.reduce((s, g, i) => s + (g.includes(n) ? 1 << (4 * i) : 0), 0));
  let hits = 0;
  for (let a = 0; a < 40; a++)
    for (let b = a + 1; b < 41; b++)
      for (let c = b + 1; c < 42; c++) {
        const abc = w[a] + w[b] + w[c];
        for (let d = c + 1; d < 43; d++)
          for (let e = d + 1; e < 44; e++) {
            const s = abc + w[d] + w[e] + 0x55555;
            for (let f = e + 1; f < 45; f++) if ((s + w[f]) & 0x88888) hits++;
          }
      }
  return hits;
}

// ---- 통계 ----
export function frequency(draws: Draw[]): number[] {
  const f: number[] = Array(MAX + 1).fill(0);
  for (const d of draws) for (const n of d[2]) f[n]++;
  return f;
}

const mean = (a: number[]) => total(a) / a.length;
const METRICS: { key: string; label: string; calc: (ds: Draw[]) => number }[] = [
  { key: 'freq', label: '번호별 빈도 편차(카이제곱)', calc: (ds) => {
    const e = ds.length * PICK / MAX;
    return total(frequency(ds).slice(1).map((x) => (x - e) ** 2 / e));
  } },
  { key: 'sum', label: '번호 합 평균', calc: (ds) => mean(ds.map((d) => total(d[2]))) },
  { key: 'odd', label: '홀수 개수 평균', calc: (ds) => mean(ds.map((d) => d[2].filter((n) => n % 2).length)) },
  { key: 'consecutive', label: '연속 번호가 있는 회차 비율', calc: (ds) =>
    mean(ds.map((d) => (d[2].some((n, i) => i > 0 && n - d[2][i - 1] === 1) ? 1 : 0))) },
  { key: 'repeat', label: '직전 회차와 겹친 개수 평균', calc: (ds) =>
    mean(ds.slice(1).map((d, i) => d[2].filter((n) => ds[i][2].includes(n)).length)) },
];

// 같은 횟수의 무작위 추첨을 여러 번 시뮬레이션해 실제 값이 얼마나 드문지(양측 p값) 구한다.
export function analyze(draws: Draw[], rng: Rng, simulations: number): TestResult[] {
  const sims = Array.from({ length: simulations }, () => {
    const ds = draws.map((): Draw => [0, '', sample(NUMBERS, PICK, rng).sort((a, b) => a - b), 0]);
    return METRICS.map((m) => m.calc(ds));
  });
  return METRICS.map((m, k) => {
    const actual = m.calc(draws), xs = sims.map((s) => s[k]);
    const tail = (test: (x: number) => boolean) => (1 + xs.filter(test).length) / (simulations + 1);
    return { key: m.key, label: m.label, actual, expected: mean(xs),
      p: Math.min(1, 2 * Math.min(tail((x) => x >= actual), tail((x) => x <= actual))) };
  });
}
