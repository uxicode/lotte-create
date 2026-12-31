// 동행복권 공 색 구간: 1~10 노랑, 11~20 파랑, 21~30 빨강, 31~40 회색, 41~45 초록
const COLORS = ['#ffc21f', '#3f97ff', '#ff5d5d', '#98a1b3', '#3cc46f'];
export const ballColor = (n: number) => COLORS[Math.floor((n - 1) / 10)];
