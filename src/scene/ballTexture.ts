import { CanvasTexture, SRGBColorSpace } from 'three';
import { ballColor } from '../lib/balls.ts';

const WIDTH = 1024, HEIGHT = 512;

/** 공의 앞뒤에 번호를 찍는다. 가로 1/4 지점이 정면(+z)이다. */
export function createBallTexture(n: number, scale = 1): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * scale;
  canvas.height = HEIGHT * scale;
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  c.fillStyle = ballColor(n);
  c.fillRect(0, 0, WIDTH, HEIGHT);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const x of [WIDTH / 4, (WIDTH * 3) / 4]) {
    const y = HEIGHT / 2;
    c.beginPath();
    c.arc(x, y, 92, 0, Math.PI * 2);
    c.fillStyle = '#fff';
    c.fill();
    c.fillStyle = '#14151a';
    c.font = '700 116px "Pretendard Variable", sans-serif';
    c.fillText(String(n), x, y + 6);
    if (n === 6 || n === 9) c.fillRect(x - 28, y + 54, 56, 9); // 뒤집혀도 구분되도록 밑줄
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
