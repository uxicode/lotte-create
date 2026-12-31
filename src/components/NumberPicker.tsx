type Mark = 'fixed' | 'excluded';
export type NumberMarks = Record<number, Mark | undefined>;

const NUMBERS = Array.from({ length: 45 }, (_, i) => i + 1);
const MARK_LABEL = { fixed: ' 고정', excluded: ' 제외' };
const nextMark = (mark?: Mark): Mark | undefined =>
  mark === undefined ? 'fixed' : mark === 'fixed' ? 'excluded' : undefined;

interface Props {
  marks: NumberMarks;
  onChange: (marks: NumberMarks) => void;
}

export function NumberPicker({ marks, onChange }: Props) {
  return (
    <div className="grid">
      {NUMBERS.map((n) => {
        const mark = marks[n];
        return (
          <button key={n} type="button" className={mark} aria-label={`${n}${mark ? MARK_LABEL[mark] : ''}`}
            onClick={() => onChange({ ...marks, [n]: nextMark(mark) })}>
            {n}
          </button>
        );
      })}
    </div>
  );
}
