// 저장된 마지막 회차 뒤에 추첨이 있었으면 그 회차만 동행복권에서 받아 src/data/draws.json에 저장한다.
// 사용법: node scripts/update-data.ts
import fs from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { analyze, seededRng, type Draw } from '../src/lib/lotto.ts';

/** 동행복권 응답 중 사용하는 항목 */
interface OfficialRound {
  ltEpsd: number;
  ltRflYmd: string;
  tm1WnNo: number; tm2WnNo: number; tm3WnNo: number; tm4WnNo: number; tm5WnNo: number; tm6WnNo: number;
  bnsWnNo: number;
}
export interface OfficialResponse { data: { list: OfficialRound[] } | null }

const OFFICIAL_ROUND = 'https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do?srchLtEpsd=';
const DATA_FILE = fileURLToPath(new URL('../src/data/draws.json', import.meta.url));
const SIMULATIONS = 4000;
const WEEK = 7 * 24 * 3600 * 1000;
/** 토요일 추첨 결과가 올라왔다고 보는 시각(한국 시간) */
const RESULT_TIME = 'T21:00:00+09:00';
/** 동행복권 서버는 새 연결을 가끔 무시한다. 오래 기다려도 소용없으므로 짧게 끊고 새로 연결한다. */
const TIMEOUT = 5000, ATTEMPTS = 6, RETRY_GAP = 1500;
const REQUEST_GAP = 3000;

function checkNumbers(no: number, numbers: number[], bonus: number) {
  const all = [...numbers, bonus];
  if (!Number.isInteger(no) || all.length !== 7 || new Set(all).size !== 7 || !all.every((n) => Number.isInteger(n) && n >= 1 && n <= 45))
    throw new Error(`${no}회 번호가 올바르지 않습니다.`);
}

/** 저장된 마지막 회차 뒤로 지금까지 추첨이 끝난 회차. 지난주 것까지 있으면 빈 배열이다. */
export function missingRounds(draws: Draw[], now: Date): [no: number, date: string][] {
  const [lastNo, lastDate] = draws[draws.length - 1];
  const count = Math.max(0, Math.floor((now.getTime() - Date.parse(lastDate + RESULT_TIME)) / WEEK));
  return Array.from({ length: count }, (_, i) =>
    [lastNo + i + 1, new Date(Date.parse(lastDate) + (i + 1) * WEEK).toISOString().slice(0, 10)]);
}

export function parseOfficial(response: OfficialResponse, no: number, date: string): Draw {
  const round = response.data?.list?.[0];
  if (!round) throw new Error(`${no}회 결과가 아직 동행복권에 없습니다.`);
  if (round.ltEpsd !== no || round.ltRflYmd !== date.replaceAll('-', ''))
    throw new Error(`${no}회(${date})를 요청했는데 ${round.ltEpsd}회(${round.ltRflYmd})가 왔습니다.`);
  const numbers = [round.tm1WnNo, round.tm2WnNo, round.tm3WnNo, round.tm4WnNo, round.tm5WnNo, round.tm6WnNo].sort((a, b) => a - b);
  checkNumbers(no, numbers, round.bnsWnNo);
  return [no, date, numbers, round.bnsWnNo];
}

/** 빠진 회차만 하나씩 받아 붙인다. 실패하면 멈추고, 그 전에 받은 회차는 남긴다. */
export async function addNewRounds(draws: Draw[], now: Date, request: (no: number) => Promise<OfficialResponse>, gap = REQUEST_GAP) {
  const added: Draw[] = [];
  let error: Error | null = null;
  try {
    for (const [no, date] of missingRounds(draws, now)) {
      if (added.length) await sleep(gap);
      added.push(parseOfficial(await request(no), no, date));
    }
  } catch (e) {
    error = e as Error;
  }
  return { draws: [...draws, ...added], added, error };
}

export async function retry<T>(task: () => Promise<T>, attempts: number, gap: number): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await task();
    } catch (e) {
      if (attempt >= attempts) throw e;
      await sleep(gap);
    }
  }
}

async function requestRound(no: number): Promise<OfficialResponse> {
  const response = await retry(async () => {
    const res = await fetch(OFFICIAL_ROUND + no, { signal: AbortSignal.timeout(TIMEOUT) });
    return { ok: res.ok, status: res.status, body: await res.text() };
  }, ATTEMPTS, RETRY_GAP).catch(() => {
    throw new Error('동행복권에 연결하지 못했습니다.');
  });
  if (!response.ok) throw new Error(`다운로드 실패: HTTP ${response.status}`);
  return JSON.parse(response.body) as OfficialResponse;
}

function save(draws: Draw[]) {
  const data = { simulations: SIMULATIONS, tests: analyze(draws, seededRng(645), SIMULATIONS), draws };
  fs.writeFileSync(DATA_FILE, JSON.stringify(data) + '\n');
}

/** 새 회차가 있으면 받아서 저장하고 결과를 알려 준다. 없으면 접속하지 않는다. */
export async function updateLatest(): Promise<{ message: string; error: Error | null }> {
  const saved = (JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) as { draws: Draw[] }).draws;
  const { draws, added, error } = await addNewRounds(saved, new Date(), requestRound);
  if (added.length) save(draws);
  const last = draws[draws.length - 1];
  return { message: added.length ? `${added.map((d) => `${d[0]}회(${d[1]})`).join(', ')} 저장` : `${last[0]}회(${last[1]})까지 저장되어 있음`, error };
}

async function main() {
  const { message, error } = await updateLatest();
  console.log(message);
  if (error) throw error;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e: Error) => { console.error('갱신 실패:', e.message); process.exitCode = 1; });
}
