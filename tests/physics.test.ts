import assert from 'node:assert/strict';
import { test } from 'vitest';
import { seededRng } from '../src/lib/lotto.ts';
import { BALL_RADIUS, closestBody, createBody, GLOBE_RADIUS, simulate, type Body } from '../src/scene/physics.ts';

const setup = () => {
  const rng = seededRng(3);
  return { rng, bodies: Array.from({ length: 45 }, (_, i) => createBody(i + 1, rng)) };
};
const run = (bodies: Body[], seconds: number, air: number, rng: () => number, each = () => {}) => {
  for (let i = 0; i < seconds * 240; i++) { simulate(bodies, 1 / 240, air, rng); each(); }
};
const distance = (b: Body) => Math.hypot(b.x, b.y, b.z);

test('balls never leave the globe, even at full air', () => {
  const { bodies, rng } = setup();
  let farthest = 0;
  run(bodies, 8, 1, rng, () => { farthest = Math.max(farthest, ...bodies.map(distance)); });
  assert.ok(farthest <= GLOBE_RADIUS - BALL_RADIUS + 1e-6, `farthest=${farthest}`);
});
test('without air the balls come to rest at the bottom', () => {
  const { bodies, rng } = setup();
  run(bodies, 6, 0, rng);
  const meanY = bodies.reduce((s, b) => s + b.y, 0) / 45;
  const fastest = Math.max(...bodies.map((b) => Math.hypot(b.vx, b.vy, b.vz)));
  assert.ok(meanY < -GLOBE_RADIUS * 0.4, `meanY=${meanY}`);
  assert.ok(fastest < 0.6, `fastest=${fastest}`);
});
test('resting balls do not sink into each other', () => {
  const { bodies, rng } = setup();
  run(bodies, 6, 0, rng);
  let closest = Infinity;
  bodies.forEach((a, i) => bodies.slice(i + 1).forEach((b) => { closest = Math.min(closest, Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)); }));
  assert.ok(closest > BALL_RADIUS * 2 * 0.85, `closest=${closest}`);
});
test('air lifts most balls through the upper half', () => {
  const { bodies, rng } = setup();
  run(bodies, 3, 0, rng);
  const lifted = new Set<number>();
  run(bodies, 6, 1, rng, () => { for (const b of bodies) if (b.y > GLOBE_RADIUS * 0.4) lifted.add(b.n); });
  assert.ok(lifted.size >= 40, `lifted=${lifted.size}`);
});
test('closestBody only considers the allowed numbers', () => {
  const { bodies } = setup();
  bodies.forEach((b, i) => { b.x = i * 0.01; b.y = 0; b.z = 0; });
  assert.equal(closestBody(bodies, [9, 4, 30], { x: 0, y: 0, z: 0 }).n, 4);
});
