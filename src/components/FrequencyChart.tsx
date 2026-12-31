import { useState } from 'react';
import type { Draw } from '../lib/lotto.ts';
import { DataTable } from './DataTable.tsx';

interface Props {
  draws: Draw[];
  /** 인덱스가 번호인 당첨 횟수 배열 (0번은 사용하지 않음) */
  frequency: number[];
}

export function FrequencyChart({ draws, frequency }: Props) {
  const [active, setActive] = useState<number | null>(null);
  const first = draws[0], last = draws[draws.length - 1];
  const expected = (draws.length * 6) / 45;
  const counts = frequency.slice(1).map((count, i) => ({ n: i + 1, count }));

  const top = Math.ceil(Math.max(...frequency) / 10) * 10;
  const step = Math.max(10, Math.ceil(top / 50) * 10);
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const y = (value: number) => `${(value / top) * 100}%`;
  const tipLeft = (n: number) => `${Math.min(94, Math.max(6, ((n - 0.5) / 45) * 100))}%`;

  return (
    <section>
      <h3>번호별 당첨 횟수</h3>
      <p className="muted">
        {first[0]}회({first[1]}) ~ {last[0]}회({last[1]}), 총 {draws.length}회. 보너스 번호 제외
      </p>
      <div className="plot">
        {ticks.map((t) => <div key={t} className="tick" style={{ bottom: y(t) }}><i>{t}</i></div>)}
        <div className="cols">
          {counts.map(({ n, count }) => (
            <div key={n} className="col" tabIndex={0} role="img" aria-label={`${n}번 ${count}회`}
              onMouseEnter={() => setActive(n)} onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(n)} onBlur={() => setActive(null)}>
              <div style={{ height: y(count) }} />
              {(n === 1 || n % 5 === 0) && <i>{n}</i>}
            </div>
          ))}
        </div>
        <div className="ref" style={{ bottom: y(expected) }} />
        <span className="refkey">무작위 기댓값 {expected.toFixed(1)}회</span>
        {active !== null && <div className="tip" style={{ left: tipLeft(active) }}>{active}번: {frequency[active]}회</div>}
      </div>
      <details>
        <summary>표로 보기</summary>
        <DataTable head={['번호', '횟수', '기댓값과의 차이']}
          rows={counts.map(({ n, count }) => [n, count, `${count > expected ? '+' : ''}${(count - expected).toFixed(1)}`])} />
      </details>
    </section>
  );
}
