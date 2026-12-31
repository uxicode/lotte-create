import { percent } from '../lib/format.ts';
import type { TestResult } from '../lib/lotto.ts';
import { DataTable } from './DataTable.tsx';

function formatValue(key: string, value: number): string {
  if (key === 'consecutive') return percent(value);
  return value.toFixed(key === 'freq' || key === 'sum' ? 1 : 2);
}

export function RandomnessReport({ tests, simulations }: { tests: TestResult[]; simulations: number }) {
  const threshold = 0.05 / tests.length; // 여러 항목을 동시에 보므로 기준을 나눈다
  const suspicious = tests.filter((t) => t.p < threshold);
  return (
    <section>
      <h3>당첨 번호에 규칙이 있을까?</h3>
      <p className="lead">
        {suspicious.length
          ? `무작위 추첨과 다르게 보이는 항목: ${suspicious.map((t) => t.label).join(', ')}`
          : '이 데이터에서는 규칙을 찾지 못했습니다. 모든 항목이 무작위 추첨에서 흔히 나오는 범위 안에 있습니다.'}
      </p>
      <DataTable head={['항목', '실제', '무작위 평균', 'p값']}
        rows={tests.map((t) => [t.label, formatValue(t.key, t.actual), formatValue(t.key, t.expected), t.p.toFixed(2)])} />
      <p className="muted help">
        같은 횟수의 무작위 추첨을 {simulations.toLocaleString()}번 시뮬레이션해 비교했습니다. p값이 {threshold.toFixed(2)}보다
        작으면 규칙을 의심할 만합니다. 데이터는 비공식 공개 자료(smok95.github.io)이므로, 실제 당첨 여부는 동행복권에서 확인하세요.
      </p>
    </section>
  );
}
