import { useState, type SubmitEvent } from 'react';
import { MAX_GAMES, type GenerateOptions, type Mode } from '../lib/lotto.ts';
import { NumberPicker, type NumberMarks } from './NumberPicker.tsx';

const MODES: { value: Mode; label: string; help: string }[] = [
  { value: 'spread', label: '분산 조합', help: '게임끼리 번호가 겹치지 않게 나눕니다' },
  { value: 'random', label: '완전 무작위', help: '실제 추첨처럼 똑같은 확률로 뽑습니다' },
  { value: 'weighted', label: '빈도 가중치', help: '자주 나온 번호 위주로, 재미로만 뽑습니다' },
];
const GAME_COUNTS = Array.from({ length: MAX_GAMES }, (_, i) => i + 1);

// 입력 중인 빈 칸을 허용하려고 문자열로 보관한다. 빈 칸은 기본값으로 처리한다.
const DEFAULT_RANGE = { sumMin: '21', sumMax: '255', oddMin: '0', oddMax: '6' };
type RangeKey = keyof typeof DEFAULT_RANGE;

interface Props {
  /** 성공하면 빈 문자열, 실패하면 오류 문구를 돌려준다 */
  onGenerate: (options: GenerateOptions) => string;
}

export function GeneratorForm({ onGenerate }: Props) {
  const [mode, setMode] = useState<Mode>('spread');
  const [games, setGames] = useState(MAX_GAMES);
  const [marks, setMarks] = useState<NumberMarks>({});
  const [range, setRange] = useState(DEFAULT_RANGE);
  const [error, setError] = useState('');
  const [noConsecutive, setNoConsecutive] = useState(false);

  const marked = (mark: 'fixed' | 'excluded') => Object.keys(marks).map(Number).filter((n) => marks[n] === mark);
  const limit = (key: RangeKey) => Number(range[key] || DEFAULT_RANGE[key]);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(onGenerate({
      mode, games, noConsecutive, fixed: marked('fixed'), excluded: marked('excluded'),
      sumMin: limit('sumMin'), sumMax: limit('sumMax'), oddMin: limit('oddMin'), oddMax: limit('oddMax'),
    }));
  };

  const reset = () => {
    setMarks({});
    setRange(DEFAULT_RANGE);
    setNoConsecutive(false);
  };

  const rangeInput = (key: RangeKey, label: string, min: number, max: number) => (
    <input type="number" aria-label={label} min={min} max={max} value={range[key]}
      onChange={(e) => setRange({ ...range, [key]: e.target.value })} />
  );

  return (
    <form onSubmit={submit} noValidate>
      <fieldset>
        <legend>생성 방식</legend>
        <div className="modes">
          {MODES.map((m) => (
            <label key={m.value}>
              <input type="radio" name="mode" value={m.value} checked={mode === m.value} onChange={() => setMode(m.value)} />
              <span><strong>{m.label}</strong><small>{m.help}</small></span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>게임 수</legend>
        <div className="counts">
          {GAME_COUNTS.map((n) => (
            <label key={n}>
              <input type="radio" name="games" value={n} checked={games === n} onChange={() => setGames(n)} />
              <span>{n}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <details>
        <summary>조건 추가</summary>
        <p className="muted">한 번 누르면 고정, 두 번 누르면 제외, 세 번 누르면 해제됩니다.</p>
        <NumberPicker marks={marks} onChange={setMarks} />
        <div className="setting">
          <span>합계</span>
          <span>{rangeInput('sumMin', '합계 최솟값', 21, 255)} ~ {rangeInput('sumMax', '합계 최댓값', 21, 255)}</span>
        </div>
        <div className="setting">
          <span>홀수 개수</span>
          <span>{rangeInput('oddMin', '홀수 개수 최솟값', 0, 6)} ~ {rangeInput('oddMax', '홀수 개수 최댓값', 0, 6)}</span>
        </div>
        <label className="setting">
          <span>연속 번호 제외</span>
          <input type="checkbox" className="switch" checked={noConsecutive} onChange={(e) => setNoConsecutive(e.target.checked)} />
        </label>
        <button type="button" className="quiet" onClick={reset}>조건 초기화</button>
        <p className="muted">조건은 취향을 반영할 뿐, 1등 확률을 높이지 않습니다.</p>
      </details>
      <div className="action">
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn primary">이 설정으로 새로 추첨</button>
      </div>
    </form>
  );
}
