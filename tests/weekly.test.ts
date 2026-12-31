import assert from 'node:assert/strict';
import { test } from 'vitest';
import { missingRounds, parseOfficial, addNewRounds, retry, type OfficialResponse } from '../scripts/update-data.ts';
import type { Draw } from '../src/lib/lotto.ts';

const saved: Draw[] = [[1254, '2026-12-12', [24, 33, 36, 39, 41, 43], 23], [1255, '2026-12-19', [4, 14, 16, 23, 31, 45], 27]];
const response = (no: number, ymd: string, numbers = [6, 5, 4, 3, 2, 1], bonus = 7): OfficialResponse => ({ data: { list: [{
  ltEpsd: no, ltRflYmd: ymd, bnsWnNo: bonus,
  tm1WnNo: numbers[0], tm2WnNo: numbers[1], tm3WnNo: numbers[2], tm4WnNo: numbers[3], tm5WnNo: numbers[4], tm6WnNo: numbers[5],
}] } });
const at = (time: string) => new Date(`${time}+09:00`);

test('nothing is due until the next Saturday draw is over', () => {
  assert.deepEqual(missingRounds(saved, at('2026-12-19T22:00')), []);
  assert.deepEqual(missingRounds(saved, at('2026-12-26T20:59')), []);
  assert.deepEqual(missingRounds(saved, at('2026-12-26T21:00')), [[1256, '2026-12-26']]);
  assert.deepEqual(missingRounds(saved, at('2027-01-01T09:00')), [[1256, '2026-12-26']]);
  assert.deepEqual(missingRounds(saved, at('2027-01-03T09:00')), [[1256, '2026-12-26'], [1257, '2027-01-02']]);
});
test('reads an official response', () => {
  assert.deepEqual(parseOfficial(response(1256, '20261226'), 1256, '2026-12-26'), [1256, '2026-12-26', [1, 2, 3, 4, 5, 6], 7]);
});
test('refuses missing, mismatched or invalid official responses', () => {
  const parse = (r: OfficialResponse) => () => parseOfficial(r, 1256, '2026-12-26');
  assert.throws(parse({ data: { list: [] } }), /1256회.*아직/);
  assert.throws(parse({ data: null }), /1256회.*아직/);
  assert.throws(parse(response(1255, '20261226')), /1256회/);
  assert.throws(parse(response(1256, '20261219')), /1256회/);
  assert.throws(parse(response(1256, '20261226', [1, 1, 3, 4, 5, 6])), /1256회/);
  assert.throws(parse(response(1256, '20261226', [0, 0, 0, 0, 0, 0], 0)), /1256회/);
});
test('does not contact the official site when last week is already saved', async () => {
  const result = await addNewRounds(saved, at('2026-12-25T12:00'), () => { throw new Error('요청하면 안 된다'); });
  assert.deepEqual(result, { draws: saved, added: [], error: null });
});
test('requests only the missing round', async () => {
  const requested: number[] = [];
  const result = await addNewRounds(saved, at('2026-12-31T12:00'), async (no) => { requested.push(no); return response(no, '20261226'); });
  assert.deepEqual(requested, [1256]);
  assert.deepEqual(result.draws.map((d) => d[0]), [1254, 1255, 1256]);
  assert.equal(saved.length, 2);
});
test('keeps rounds received before a failure and stops there', async () => {
  const requested: number[] = [];
  const result = await addNewRounds(saved, at('2027-01-10T12:00'), async (no) => {
    requested.push(no);
    if (no === 1257) throw new Error('응답 없음');
    return response(no, '20261226');
  }, 0);
  assert.deepEqual(requested, [1256, 1257]);
  assert.deepEqual(result.added.map((d) => d[0]), [1256]);
  assert.match(result.error!.message, /응답 없음/);
});
test('opens a new connection when one is ignored, and gives up after the limit', async () => {
  let calls = 0;
  assert.equal(await retry(async () => { if (++calls < 3) throw new Error('무시됨'); return 'ok'; }, 5, 0), 'ok');
  assert.equal(calls, 3);
  calls = 0;
  await assert.rejects(retry(async () => { calls++; throw new Error('무시됨'); }, 5, 0), /무시됨/);
  assert.equal(calls, 5);
});
