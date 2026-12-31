export const percent = (x: number) => `${(x * 100).toFixed(1)}%`;
/** 2026-08-29 → 2026.08.29 */
export const dateLabel = (date: string) => date.replaceAll('-', '.');
export const gameLabel = (index: number) => 'ABCDE'[index];
