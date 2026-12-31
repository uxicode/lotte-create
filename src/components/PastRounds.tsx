import { useState } from 'react';
import { findRounds } from '../lib/draw.ts';
import { dateLabel } from '../lib/format.ts';
import type { Draw } from '../lib/lotto.ts';
import { Ball } from './Ball.tsx';

/** 한 번에 그리는 회차 수. 전부 그리면 휴대폰에서 메모리가 부족해진다. */
const PAGE = 20;

interface Props {
  draws: Draw[];
  /** 지금 보고 있는 회차 */
  selected?: number;
  onSelect: (round: Draw) => void;
  /** 번호 생성 화면으로 돌아가기 */
  onLeave: () => void;
}

export function PastRounds({ draws, selected, onSelect, onLeave }: Props) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const found = findRounds(draws, query);
  return (
    <section>
      <p className="muted">회차를 고르면 추첨기가 그 회차의 실제 당첨 번호를 뽑습니다. 공이 나오는 순서는 실제 방송과 다를 수 있습니다.</p>
      <input type="search" className="search" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }}
        aria-label="회차 또는 날짜로 찾기" placeholder="회차 또는 날짜 (예: 1239, 2026-08)" />
      {selected !== undefined && <button type="button" className="quiet" onClick={onLeave}>번호 생성으로 돌아가기</button>}
      <ul className="rounds">
        {found.slice(0, limit).map((round) => {
          const [no, date, numbers, bonus] = round;
          return (
            <li key={no}>
              <button type="button" aria-current={no === selected || undefined} onClick={() => onSelect(round)}>
                <span className="round-head"><strong>{no}회</strong><small>{dateLabel(date)}</small></span>
                <span className="round-balls">
                  {numbers.map((n) => <Ball key={n} n={n} />)}
                  <i className="plus" role="img" aria-label="보너스">+</i><Ball n={bonus} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {found.length > limit && <button type="button" className="quiet more" onClick={() => setLimit(limit + PAGE)}>이전 회차 더 보기</button>}
      {!found.length && <p className="muted" role="status">찾는 회차가 없습니다. {draws[0][0]}회부터 {draws[draws.length - 1][0]}회까지 볼 수 있습니다.</p>}
    </section>
  );
}
