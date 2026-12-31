import type { ReactNode } from 'react';
import { draws, numberFrequency } from '../data/index.ts';
import type { LottoDraw, Replay } from '../lib/draw.ts';
import { dateLabel, gameLabel, percent } from '../lib/format.ts';

export type Stage =
  | { phase: 'intro' }
  | { phase: 'draw'; game: number; drawn: number[] }
  | { phase: 'result' };

interface Props { stage: Stage; show: LottoDraw | Replay }

export function StageTitle({ stage, show }: Props) {
  const games = show.games.length, round = 'round' in show ? show.round : null;
  const since = draws[0][1].slice(0, 4);
  let content: { id: string; eyebrow: ReactNode; title: ReactNode; detail: ReactNode } | undefined;
  const label = (game: number) => <em>{round ? `${round[0]}회` : `${gameLabel(game)}게임`}</em>;
  if (round && stage.phase !== 'draw') {
    content = { id: `${stage.phase}-${round[0]}`, eyebrow: <em>{dateLabel(round[1])} 추첨</em>, title: <>{round[0]}<span className="unit">회</span></>,
      detail: stage.phase === 'intro' ? '실제 당첨 번호를 다시 추첨합니다' : '실제 당첨 번호와 보너스 번호' };
  } else if (stage.phase === 'intro') {
    content = { id: 'intro', eyebrow: '로또 6/45', title: <span className="words">오늘의<br />번호는?</span>,
      detail: `공 45개에서 6개씩 ${games}게임을 추첨합니다` };
  } else if (stage.phase === 'draw' && !stage.drawn.length) {
    content = { id: `${stage.game}-mix`, eyebrow: label(stage.game), title: <span className="words">공을<br />섞는 중</span>, detail: '곧 첫 번째 공이 나옵니다' };
  } else if (stage.phase === 'draw') {
    const number = stage.drawn[stage.drawn.length - 1];
    content = { id: `${stage.game}-${stage.drawn.length}`, eyebrow: <>{label(stage.game)} · {stage.drawn.length > 6 ? '보너스 공' : `${stage.drawn.length}번째 공`}</>, title: number,
      detail: `${since}년부터 ${draws.length}회 중 ${numberFrequency[number]}번 당첨` };
  } else if (!('round' in show)) {
    const { odds, note } = show;
    content = { id: 'result', eyebrow: <em>5등 이상이 하나라도 나올 확률</em>, title: percent(odds.actual),
      detail: <>{games > 1 && `무작위로 ${games}게임을 고르면 평균 ${percent(odds.random)}`}{note && <small>{note}</small>}</> };
  }
  if (!content) return null;
  return (
    <div className="title" aria-live="polite">
      <div key={content.id}>
        <p className="eyebrow">{content.eyebrow}</p>
        <p className="display">{content.title}</p>
        <p className="detail">{content.detail}</p>
      </div>
    </div>
  );
}
