import { dateLabel, gameLabel } from './format.ts';
import { countWinning, generate, TOTAL_COMBINATIONS, type Draw, type GenerateOptions } from './lotto.ts';

export interface Odds { actual: number; random: number }

export interface LottoDraw {
  games: number[][];
  odds: Odds;
  note: string;
}

/** 지난 회차 다시 보기 */
export interface Replay {
  games: number[][];
  round: Draw;
}

export function createDraw(options: GenerateOptions): LottoDraw {
  const { games, overlapped } = generate(options);
  const single = countWinning([games[0]]) / TOTAL_COMBINATIONS;
  const spread = (options.mode ?? 'spread') === 'spread' && games.length > 1;
  return {
    games,
    odds: { actual: countWinning(games) / TOTAL_COMBINATIONS, random: 1 - (1 - single) ** games.length },
    note: !spread ? '' : overlapped ? '조건 때문에 일부 번호가 게임끼리 겹쳤습니다.'
      : options.fixed?.length ? '고정수 때문에 분산 효과가 줄었습니다.' : '',
  };
}

/** 같은 회차를 다시 골라도 추첨기가 처음부터 시작하도록 매번 새로 만든다 */
export const createReplay = (round: Draw): Replay => ({ games: [[...round[2]]], round });

/** 지금 나올 수 있는 번호. 보너스는 당첨 번호 6개가 모두 나온 뒤에만 나온다. */
export function drawable(game: number[], drawn: number[], bonus?: number): number[] {
  const rest = game.filter((n) => !drawn.includes(n));
  return rest.length || bonus === undefined || drawn.includes(bonus) ? rest : [bonus];
}

/** 회차("1239") 또는 날짜("2026", "2026-08", "2026년 8월 29일")로 찾는다. 최신 회차가 먼저 온다. */
export function findRounds(draws: Draw[], query: string): Draw[] {
  const newest = draws.toReversed();
  if (!query.trim()) return newest;
  const key = (query.match(/\d+/g) ?? []).map((part) => part.padStart(2, '0')).join('-');
  return key ? newest.filter(([no, date]) => String(no).startsWith(key) || date.startsWith(key)) : [];
}

export function copyText(show: LottoDraw | Replay): string {
  if (!('round' in show)) return show.games.map((g, i) => `${gameLabel(i)}: ${g.join(', ')}`).join('\n');
  const [no, date, numbers, bonus] = show.round;
  return `${no}회(${dateLabel(date)}): ${numbers.join(', ')} + 보너스 ${bonus}`;
}
