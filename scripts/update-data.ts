// 추첨 데이터를 받아 검사한 뒤 src/data/draws.json을 만든다.
// 사용법: node scripts/update-data.ts [--from YYYY-MM-DD] [--to YYYY-MM-DD]
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { analyze, seededRng, type Draw } from '../src/lib/lotto.ts';

export interface SourceRecord {
  draw_no: number;
  date: string;
  numbers: number[];
  bonus_no: number;
}

const SOURCE = 'https://smok95.github.io/lotto/results/all.json';
const SIMULATIONS = 4000;
const WEEK = 7 * 24 * 3600 * 1000;

export function selectDraws(records: SourceRecord[], from: string, to: string): Draw[] {
  const draws = records
    .map((r): Draw => [r.draw_no, String(r.date).slice(0, 10), [...r.numbers].sort((a, b) => a - b), r.bonus_no])
    .filter((d) => d[1] >= from && d[1] <= to)
    .sort((a, b) => a[0] - b[0]);
  if (!draws.length) throw new Error('해당 기간의 데이터가 없습니다.');
  draws.forEach(([no, date, numbers, bonus], i) => {
    const all = [...numbers, bonus];
    if (!Number.isInteger(no) || all.length !== 7 || new Set(all).size !== 7 || !all.every((n) => Number.isInteger(n) && n >= 1 && n <= 45))
      throw new Error(`${no}회 번호가 올바르지 않습니다.`);
    if (i && (no !== draws[i - 1][0] + 1 || Date.parse(date) - Date.parse(draws[i - 1][1]) !== WEEK))
      throw new Error(`${no}회 앞에 누락이 있거나 날짜가 맞지 않습니다.`);
  });
  return draws;
}

async function main() {
  const { values } = parseArgs({ options: {
    from: { type: 'string', default: '2023-01-01' },
    to: { type: 'string', default: '9999-12-31' },
  } });
  const res = await fetch(SOURCE, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`다운로드 실패: HTTP ${res.status}`);
  const draws = selectDraws((await res.json()) as SourceRecord[], values.from, values.to);
  const data = { source: SOURCE, simulations: SIMULATIONS, tests: analyze(draws, seededRng(645), SIMULATIONS), draws };
  const file = fileURLToPath(new URL('../src/data/draws.json', import.meta.url));
  fs.writeFileSync(file, JSON.stringify(data) + '\n');
  const last = draws[draws.length - 1];
  console.log(`${draws[0][0]}회(${draws[0][1]}) ~ ${last[0]}회(${last[1]}), 총 ${draws.length}회 저장`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e: Error) => { console.error('갱신 실패:', e.message); process.exitCode = 1; });
}
