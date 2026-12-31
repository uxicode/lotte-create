import type { Draw, TestResult } from '../lib/lotto.ts';
import { frequency } from '../lib/lotto.ts';
import raw from './draws.json';

export const { simulations } = raw;
export const tests: TestResult[] = raw.tests;
// JSON에서는 튜플 타입이 추론되지 않는다. 형식은 update-data.ts가 저장 전에 검사한다.
export const draws = raw.draws as unknown as Draw[];
export const numberFrequency = frequency(draws);
