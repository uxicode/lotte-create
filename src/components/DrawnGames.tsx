import { useState } from 'react';
import { gameLabel } from '../lib/format.ts';
import { Ball } from './Ball.tsx';

interface Props {
  games: number[][];
  /** 지금 추첨 중인 게임 */
  current: number;
  drawn: number[];
  bonus?: number;
}

/** 좁은 화면에서 추첨 중에 게임별 번호를 보여 준다. 끝난 게임은 버튼을 눌러 다시 볼 수 있다. */
export function DrawnGames({ games, current, drawn, bonus }: Props) {
  const [selected, setSelected] = useState(current);
  const live = selected === current;
  const numbers = live ? drawn.slice(0, 6) : games[selected];
  return (
    <section className="drawn-games glass" aria-label="게임별 번호">
      {games.length > 1 && (
        <div className="game-tabs">
          {games.map((_, i) => (
            <button key={i} type="button" aria-label={`${gameLabel(i)}게임 번호 보기`} aria-pressed={i === selected}
              disabled={i > current} onClick={() => setSelected(i)}>{gameLabel(i)}</button>
          ))}
        </div>
      )}
      <div className="drawn-balls">
        {Array.from({ length: 6 }, (_, i) => (i < numbers.length ? <Ball key={i} n={numbers[i]} /> : <i key={i} className="empty" />))}
        {bonus !== undefined && <><i className="plus" role="img" aria-label="보너스">+</i>{drawn.length > 6 ? <Ball n={bonus} /> : <i className="empty" />}</>}
      </div>
    </section>
  );
}
