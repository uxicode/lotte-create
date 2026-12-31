import {
  AdditiveBlending, BackSide, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, FrontSide, Group, LatheGeometry, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, PlaneGeometry, ShaderMaterial, ShadowMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
  type BufferGeometry, type Material, type Side,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BALL_RADIUS, GLOBE_RADIUS } from './physics.ts';

export const FLOOR = -3.05;
/** 유리구 꼭대기에서 공이 빨려 들어가는 지점 */
export const MOUTH = new Vector3(0, 1.62, 0);
const TRAY = { x: 0, y: -2.3, z: 2.35 };
const SLOT_GAP = 0.6;

const TUBE_POINTS = [
  MOUTH, new Vector3(0, 2.5, 0), new Vector3(0.75, 3.05, 0.05), new Vector3(1.85, 2.75, 0.2), new Vector3(2.55, 1.7, 0.45),
  new Vector3(2.75, 0.2, 0.85), new Vector3(2.65, -1.1, 1.5),
];
const TUBE_END = TUBE_POINTS.length - 1 + 0.8; // 관은 받침대 바로 위까지 이어진다
const RAIL_ENTRY = new Vector3(2.3, TRAY.y + BALL_RADIUS + 0.12, 2.2);

/** 받침대의 자리. 보너스까지 7개면 간격을 좁히고 보너스 공을 조금 떨어뜨려 놓는다. */
export function slotPosition(slot: number, count = 6) {
  const x = count === 7 ? -1.5 + slot * 0.53 + (slot === 6 ? 0.22 : 0) : (slot - 2.5) * SLOT_GAP;
  return new Vector3(TRAY.x + x, TRAY.y + BALL_RADIUS, TRAY.z);
}

/** 유리구에서 관을 지나 받침대의 slot번째 자리까지 가는 길 */
export function createPath(slot: number, count = 6) {
  const target = slotPosition(slot, count), landing = slotPosition(5.4);
  landing.x = Math.max(landing.x, target.x + 0.2); // 자리를 지나쳤다가 되돌아오지 않게 한다
  return new CatmullRomCurve3([...TUBE_POINTS, RAIL_ENTRY, landing, target], false, 'centripetal');
}

/** 가장자리만 밝게 빛나는 유리 테두리 */
function rimMaterial(strength: number) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { tint: { value: new Color('#ffffff') }, strength: { value: strength } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 tint; uniform float strength; varying vec3 vN; varying vec3 vV;
      void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6); gl_FragColor = vec4(tint, f * strength); }`,
  });
}

export function buildMachine(): Group {
  const machine = new Group();
  const add = (geometry: BufferGeometry, material: Material, shadow = true) => {
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = shadow;
    machine.add(mesh);
    return mesh;
  };
  const metal = new MeshStandardMaterial({ color: '#dfe3ee', metalness: 1, roughness: 0.22 });
  const lacquer = new MeshPhysicalMaterial({ color: '#3352f5', roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
  const white = new MeshPhysicalMaterial({ color: '#f4f5fb', roughness: 0.4, clearcoat: 0.6 });
  const dark = new MeshStandardMaterial({ color: '#20253a', roughness: 0.6, metalness: 0.4 });
  const glass = (side: Side) => new MeshPhysicalMaterial({
    color: '#dfe8ff', transparent: true, opacity: 0.13, roughness: 0.03, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side });

  // 유리구: 뒷면은 공보다 먼저, 앞면은 나중에 그린다
  const sphere = new SphereGeometry(GLOBE_RADIUS + 0.03, 64, 48);
  add(sphere, glass(BackSide), false).renderOrder = 1;
  add(sphere, glass(FrontSide), false).renderOrder = 3;
  add(sphere, rimMaterial(0.75), false).renderOrder = 4;

  // 받침: 유리구를 감싸는 컵과 아래로 퍼지는 몸체
  // 점은 바깥쪽 아래에서 안쪽 위로 이어야 면이 바깥을 향한다
  const profile = [[1.62, FLOOR], [1.55, -2.85], [1.2, -2.45], [1.16, -2.1], [1.2, -1.72], [1.12, -1.72], [0.95, -2.08], [0, -2.08]];
  add(new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), 72), lacquer);
  const collar = add(new TorusGeometry(1.14, 0.06, 16, 80), metal);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -1.7;
  // 바람이 나오는 송풍구
  const vent = add(new CylinderGeometry(0.62, 0.62, 0.04, 48), dark);
  vent.position.y = -1.93;
  for (const r of [0.18, 0.36, 0.54]) {
    const ring = add(new TorusGeometry(r, 0.018, 8, 48), metal);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.9;
  }

  // 공이 빨려 올라가는 투명한 관. 마지막 자리로 가는 길의 앞부분을 그대로 따라간다
  const path = createPath(5), end = path.points.length - 1;
  const covered = Array.from({ length: 40 }, (_, i) => path.getPoint((i / 39) * (TUBE_END / end)));
  const tube = new TubeGeometry(new CatmullRomCurve3(covered), 120, BALL_RADIUS + 0.07, 24);
  add(tube, glass(DoubleSide), false).renderOrder = 5;
  add(tube, rimMaterial(0.6), false).renderOrder = 6;
  const cuff = (at: number) => {
    const ring = add(new TorusGeometry(BALL_RADIUS + 0.09, 0.045, 12, 40), metal);
    const t = (at * TUBE_END) / end;
    ring.position.copy(path.getPoint(t));
    ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), path.getTangent(t));
  };
  [0.066, 0.45, 1].forEach(cuff);

  // 받침대
  const bed = add(new RoundedBoxGeometry(4.3, 0.2, 0.86, 4, 0.09), white);
  bed.position.set(TRAY.x + 0.15, TRAY.y - 0.13, TRAY.z);
  for (const z of [-0.2, 0.2]) {
    const rail = add(new CylinderGeometry(0.035, 0.035, 4.1, 12), metal);
    rail.rotation.z = Math.PI / 2;
    rail.position.set(TRAY.x + 0.15, TRAY.y + 0.03, TRAY.z + z);
  }
  const stop = add(new RoundedBoxGeometry(0.1, 0.36, 0.6, 3, 0.04), lacquer);
  stop.position.set(slotPosition(0).x - BALL_RADIUS - 0.07, TRAY.y + 0.12, TRAY.z);
  for (const x of [-1.4, 1.7]) {
    const height = TRAY.y - 0.2 - FLOOR;
    const leg = add(new CylinderGeometry(0.07, 0.09, height, 16), metal);
    leg.position.set(x, FLOOR + height / 2, TRAY.z);
  }

  const floor = add(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.2, color: '#26306b' }), false);
  floor.receiveShadow = true;
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR;
  return machine;
}
