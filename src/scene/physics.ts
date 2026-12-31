// 유리구 안에서 공이 부딪히며 섞이는 계산. 렌더링과 무관한 순수 로직이다.
import type { Rng } from '../lib/lotto.ts';

export const GLOBE_RADIUS = 2;
export const BALL_RADIUS = 0.25;
const GRAVITY = 9.8;
const BOUNCE = 0.45;
const MAX_SPEED = 9;
const JET_RADIUS = 0.75; // 바닥 중앙에서 올라오는 바람 기둥의 폭

export interface Point { x: number; y: number; z: number }
export interface Body extends Point {
  n: number;
  vx: number; vy: number; vz: number;
  /** 회전 속도 */
  wx: number; wy: number; wz: number;
}

export function createBody(n: number, rng: Rng): Body {
  const angle = rng() * Math.PI * 2, r = rng() * 0.9;
  return { n, x: Math.cos(angle) * r, y: 0.2 + rng() * 1.1, z: Math.sin(angle) * r,
    vx: 0, vy: 0, vz: 0, wx: (rng() - 0.5) * 6, wy: (rng() - 0.5) * 6, wz: (rng() - 0.5) * 6 };
}

/** air: 0이면 바람 없음, 1이면 최대 */
export function simulate(bodies: Body[], dt: number, air: number, rng: Rng) {
  for (const b of bodies) {
    b.vy -= GRAVITY * dt;
    if (air > 0) {
      const radial = Math.hypot(b.x, b.z) || 0.01;
      const jet = Math.exp(-((radial / JET_RADIUS) ** 2)) * (1 - (b.y / GLOBE_RADIUS) * 0.5);
      b.vy += air * jet * 44 * dt;
      // 아래에서는 중앙으로 빨려들고 위에서는 바깥으로 퍼져 순환한다
      const flow = air * (b.y > 0 ? 7 : -9) * dt;
      b.vx += (b.x / radial) * flow - b.z * air * 2 * dt;
      b.vz += (b.z / radial) * flow + b.x * air * 2 * dt;
      const gust = air * 70 * dt;
      b.vx += (rng() - 0.5) * gust; b.vy += (rng() - 0.5) * gust; b.vz += (rng() - 0.5) * gust;
    }
    const speed = Math.hypot(b.vx, b.vy, b.vz);
    const damp = Math.exp(-dt * 0.5) * (speed > MAX_SPEED ? MAX_SPEED / speed : 1);
    b.vx *= damp; b.vy *= damp; b.vz *= damp;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  }
  collide(bodies);
  for (const b of bodies) containInGlobe(b, dt);
}

function collide(bodies: Body[]) {
  const reach = BALL_RADIUS * 2;
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    for (let j = i + 1; j < bodies.length; j++) {
      const b = bodies[j];
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, square = dx * dx + dy * dy + dz * dz;
      if (square >= reach * reach) continue;
      const d = Math.sqrt(square) || 0.001, nx = dx / d, ny = dy / d, nz = dz / d, push = (reach - d) / 2;
      a.x -= nx * push; a.y -= ny * push; a.z -= nz * push;
      b.x += nx * push; b.y += ny * push; b.z += nz * push;
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.vz - b.vz) * nz;
      if (closing <= 0) continue;
      const impulse = (closing * (1 + (closing > 0.5 ? BOUNCE : 0))) / 2; // 약한 접촉은 튕기지 않아야 가라앉는다
      a.vx -= impulse * nx; a.vy -= impulse * ny; a.vz -= impulse * nz;
      b.vx += impulse * nx; b.vy += impulse * ny; b.vz += impulse * nz;
    }
  }
}

function containInGlobe(b: Body, dt: number) {
  const limit = GLOBE_RADIUS - BALL_RADIUS, d = Math.hypot(b.x, b.y, b.z);
  if (d <= limit) return;
  const nx = b.x / d, ny = b.y / d, nz = b.z / d;
  b.x = nx * limit; b.y = ny * limit; b.z = nz * limit;
  const outward = b.vx * nx + b.vy * ny + b.vz * nz;
  if (outward > 0) {
    const k = outward * (1 + (outward > 0.5 ? BOUNCE : 0));
    b.vx -= k * nx; b.vy -= k * ny; b.vz -= k * nz;
  }
  const friction = Math.exp(-dt * 1.5);
  b.vx *= friction; b.vy *= friction; b.vz *= friction;
  // 벽을 따라 구르도록 회전을 속도에 맞춘다 (벽 안쪽을 구르므로 법선은 -n)
  const blend = Math.min(1, dt * 12), k = 1 / BALL_RADIUS;
  b.wx += ((-ny * b.vz + nz * b.vy) * k - b.wx) * blend;
  b.wy += ((-nz * b.vx + nx * b.vz) * k - b.wy) * blend;
  b.wz += ((-nx * b.vy + ny * b.vx) * k - b.wz) * blend;
}

export function closestBody(bodies: Body[], allowed: number[], point: Point): Body {
  const distance = (b: Body) => Math.hypot(b.x - point.x, b.y - point.y, b.z - point.z);
  return bodies.filter((b) => allowed.includes(b.n)).reduce((best, b) => (distance(b) < distance(best) ? b : best));
}
