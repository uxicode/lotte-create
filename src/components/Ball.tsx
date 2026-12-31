import type { CSSProperties } from 'react';
import { ballColor } from '../lib/balls.ts';

export function Ball({ n, className = '', style }: { n: number; className?: string; style?: CSSProperties }) {
  return (
    <span className={`ball ${className}`} style={{ '--ball': ballColor(n), ...style } as CSSProperties}>
      <span>{n}</span>
    </span>
  );
}
