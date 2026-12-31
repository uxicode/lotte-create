import {
  CatmullRomCurve3, DirectionalLight, Euler, Group, HemisphereLight, Material, MathUtils, Mesh, MeshPhysicalMaterial,
  NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, SphereGeometry, Texture, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { drawable } from '../lib/draw.ts';
import { createBallTexture } from './ballTexture.ts';
import { buildMachine, createPath, MOUTH, slotPosition } from './buildMachine.ts';
import { BALL_RADIUS, closestBody, createBody, simulate, type Body } from './physics.ts';

export interface MachineEvents {
  onGameStart: (game: number) => void;
  onBall: (game: number, number: number) => void;
  onFinish: () => void;
}

// 연출 시간(초)
const FIRST_MIX = 2.6, MIX = 1.5, BALL_INTERVAL = 2.3, TRAVEL = 1.9, SETTLE = 0.6, CLOSE_UP = 2.4, RETURN = 0.6;
const SUCTION_SPEED = 5.5;
const PHYSICS_STEP = 1 / 240;
const FIELD_OF_VIEW = 28;
// 받침대에 멈춘 공은 번호가 카메라를 향하도록 살짝 위를 본다
const FACING = new Quaternion().setFromEuler(new Euler(-0.22, 0, 0));

type Phase = 'idle' | 'mixing' | 'drawing' | 'closeUp' | 'returning' | 'done';
interface Traveler { n: number; slot: number; path: CatmullRomCurve3; stage: 'suction' | 'path' | 'tray'; time: number }

export class LottoMachine {
  speed = 1;
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 100);
  private balls = new Map<number, Mesh>();
  private bodies: Body[] = [];
  private travelers: Traveler[] = [];
  private games: number[][] = [];
  private bonus?: number;
  private game = 0;
  private phase: Phase = 'idle';
  private phaseTime = 0;
  private sinceCapture = 0;
  private air = 0;
  private closeUp = 0;
  private clock = 0;
  private yaw = 0;
  private yawTarget = 0;
  private leftover = 0;
  private frame = 0;
  private previous = 0;
  private visible = true;
  private wide = { distance: 14, lookY: 0 };
  private wideTarget = { ...this.wide };
  private closeDistance = { 6: 7, 7: 7 };
  private resizeObserver: ResizeObserver;
  private listeners = new AbortController();
  private canvas: HTMLCanvasElement;
  private events: MachineEvents;
  /** 휴대폰은 메모리가 적어 그림과 그림자를 작게 만든다. 공도 작게 보이므로 차이가 드러나지 않는다. */
  private small = matchMedia('(max-width: 860px)').matches;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(canvas: HTMLCanvasElement, events: MachineEvents) {
    this.canvas = canvas;
    this.events = events;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const pmrem = new PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();
    const key = new DirectionalLight('#ffffff', 1.7);
    key.position.set(-4, 8, 7);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(this.small ? 1024 : 2048);
    key.shadow.radius = 5;
    key.shadow.bias = -0.001;
    key.shadow.normalBias = 0.06;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
    this.scene.add(key, new HemisphereLight('#ffffff', '#aab4ff', 0.55), buildMachine(), this.createBalls());

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.resize();
    this.listenToDrag();
    this.previous = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  /** 공을 모두 유리구에 넣고 처음 상태로 되돌린다. bonus가 있으면 6개 뒤에 보너스 공을 뽑는다. */
  load(games: number[][], bonus?: number) {
    this.games = games;
    this.bonus = bonus;
    this.game = 0;
    this.travelers = [];
    this.bodies = [...this.balls.keys()].map((n) => createBody(n, Math.random));
    for (const mesh of this.balls.values()) mesh.scale.setScalar(1);
    this.enter('idle');
  }

  start() {
    if (this.phase !== 'idle') return;
    this.events.onGameStart(0);
    this.enter('mixing');
  }

  setVisible(visible: boolean) {
    if (visible === this.visible) return;
    this.visible = visible;
    cancelAnimationFrame(this.frame);
    if (visible) {
      this.previous = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.listeners.abort();
    this.resizeObserver.disconnect();
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      for (const material of [object.material].flat() as Material[]) {
        if ('map' in material && material.map instanceof Texture) material.map.dispose();
        material.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }

  private createBalls(): Group {
    const group = new Group(), geometry = new SphereGeometry(BALL_RADIUS, 40, 28);
    for (let n = 1; n <= 45; n++) {
      const material = new MeshPhysicalMaterial({ map: createBallTexture(n, this.small ? 0.5 : 1), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.12 });
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.quaternion.random();
      this.balls.set(n, mesh);
      group.add(mesh);
    }
    return group;
  }

  private get ballCount() {
    return this.bonus === undefined ? 6 : 7;
  }

  private enter(phase: Phase) {
    this.phase = phase;
    this.phaseTime = 0;
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const real = Math.min(0.05, (now - this.previous) / 1000);
    this.previous = now;
    const dt = real * this.speed;
    this.advance(dt);
    this.moveBodies(dt);
    this.moveTravelers(dt);
    this.moveCamera(real);
    this.renderer.render(this.scene, this.camera);
  };

  // ---- 진행 순서 ----
  private advance(dt: number) {
    this.phaseTime += dt;
    this.sinceCapture += dt;
    const blowing = this.phase === 'mixing' || this.phase === 'drawing';
    this.air = MathUtils.damp(this.air, blowing ? 1 : 0, blowing ? 3 : 5, dt);

    if (this.phase === 'mixing' && this.phaseTime > (this.game ? MIX : FIRST_MIX)) {
      this.sinceCapture = Infinity;
      this.enter('drawing');
    } else if (this.phase === 'drawing') {
      const full = this.travelers.length === this.ballCount;
      if (!full && this.sinceCapture >= BALL_INTERVAL) this.capture();
      else if (full && this.travelers.every((t) => t.stage === 'tray' && t.time > SETTLE)) this.enter('closeUp');
    } else if (this.phase === 'closeUp' && this.phaseTime > CLOSE_UP) {
      if (this.game + 1 < this.games.length) this.enter('returning');
      else { this.enter('done'); this.events.onFinish(); }
    } else if (this.phase === 'returning' && this.phaseTime > RETURN) {
      for (const { n } of this.travelers) this.bodies.push(createBody(n, Math.random));
      this.travelers = [];
      this.game++;
      this.events.onGameStart(this.game);
      this.enter('mixing');
    }
  }

  /** 이번 게임에서 나올 번호 중 관 입구에 가장 가까운 공을 빨아들인다 */
  private capture() {
    const remaining = drawable(this.games[this.game], this.travelers.map((t) => t.n), this.bonus);
    const { n } = closestBody(this.bodies, remaining, MOUTH);
    this.bodies = this.bodies.filter((b) => b.n !== n);
    const slot = this.travelers.length;
    this.travelers.push({ n, slot, path: createPath(slot, this.ballCount), stage: 'suction', time: 0 });
    this.sinceCapture = 0;
  }

  // ---- 공 움직임 ----
  private moveBodies(dt: number) {
    this.leftover = Math.min(this.leftover + dt, 0.12);
    for (; this.leftover >= PHYSICS_STEP; this.leftover -= PHYSICS_STEP) simulate(this.bodies, PHYSICS_STEP, this.air, Math.random);
    for (const b of this.bodies) {
      const mesh = this.balls.get(b.n)!;
      mesh.position.set(b.x, b.y, b.z);
      mesh.scale.setScalar(MathUtils.damp(mesh.scale.x, 1, 10, dt));
      this.spin(mesh, new Vector3(b.wx, b.wy, b.wz), dt);
    }
  }

  private spin(mesh: Mesh, velocity: Vector3, dt: number) {
    const speed = velocity.length();
    if (speed > 0.05) mesh.quaternion.premultiply(new Quaternion().setFromAxisAngle(velocity.divideScalar(speed), speed * dt));
  }

  private moveTravelers(dt: number) {
    for (const t of this.travelers) {
      const mesh = this.balls.get(t.n)!;
      t.time += dt;
      if (t.stage === 'suction') {
        const toMouth = MOUTH.clone().sub(mesh.position), distance = toMouth.length();
        const move = SUCTION_SPEED * (0.4 + t.time * 2) * dt;
        if (distance <= move) { mesh.position.copy(MOUTH); t.stage = 'path'; t.time = 0; }
        else mesh.position.addScaledVector(toMouth, move / distance);
        this.spin(mesh, new Vector3(4, 2, 3), dt);
      } else if (t.stage === 'path') {
        const progress = Math.min(1, t.time / TRAVEL);
        const before = mesh.position.clone();
        t.path.getPointAt(1 - (1 - progress) ** 1.7, mesh.position);
        const step = mesh.position.clone().sub(before);
        if (dt > 0) this.spin(mesh, new Vector3(0, 1, 0).cross(step).divideScalar(BALL_RADIUS * dt), dt);
        if (progress > 0.72) mesh.quaternion.slerp(FACING, 1 - Math.exp(-dt * 9));
        if (progress === 1) { t.stage = 'tray'; t.time = 0; this.events.onBall(this.game, t.n); }
      } else {
        mesh.position.copy(slotPosition(t.slot, this.ballCount));
        mesh.quaternion.slerp(FACING, 1 - Math.exp(-dt * 9));
        if (this.phase === 'returning') mesh.scale.setScalar(Math.max(0.01, 1 - this.phaseTime / (RETURN * 0.8)));
      }
    }
  }

  // ---- 카메라 ----
  private moveCamera(dt: number) {
    this.clock += dt;
    const close = this.phase === 'closeUp' || this.phase === 'done' ? 1 : 0;
    this.closeUp = this.calm ? close : MathUtils.damp(this.closeUp, close, 3.2, dt);
    for (const key of ['distance', 'lookY'] as const)
      this.wide[key] = this.calm ? this.wideTarget[key] : MathUtils.damp(this.wide[key], this.wideTarget[key], 4, dt);
    this.yaw = MathUtils.damp(this.yaw, this.yawTarget, 6, dt);
    const sway = this.calm ? 0 : Math.sin(this.clock * 0.35) * 0.07;
    const angle = (this.yaw + sway) * (1 - this.closeUp), { distance, lookY } = this.wide;
    const wideLook = new Vector3(0.3, lookY, 0), closeLook = slotPosition(2.5), closeDistance = this.closeDistance[this.ballCount];
    if (this.ballCount === 7) closeLook.x = 0.2; // 보너스 공까지 가운데에 오게 한다
    const wideFrom = new Vector3(0.3 + Math.sin(angle) * distance, lookY + 1.5, Math.cos(angle) * distance);
    const closeFrom = closeLook.clone().add(new Vector3(0, closeDistance * 0.2, closeDistance));
    this.camera.position.lerpVectors(wideFrom, closeFrom, this.closeUp);
    this.camera.lookAt(wideLook.lerp(closeLook, this.closeUp));
  }

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.fit();
    this.wide = { ...this.wideTarget }; // 창 크기가 바뀔 때는 바로 맞춘다
    if (!this.visible) this.renderer.render(this.scene, this.camera); // 크기를 바꾸면 화면이 지워진다
  }

  /** 글씨와 버튼을 뺀 영역 안에 추첨기 전체가 들어오도록 거리를 정한다 */
  fit() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (!width || !height) return;
    const style = getComputedStyle(this.canvas);
    const top = parseFloat(style.getPropertyValue('--safe-top')) || 0, bottom = parseFloat(style.getPropertyValue('--safe-bottom')) || 0;
    const visibleHeight = Math.max((7 * height) / Math.max(120, height - top - bottom), (6.2 * height) / width);
    this.wideTarget = {
      distance: visibleHeight / 2 / Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2)) + 1.2,
      lookY: 0.1 + ((top - bottom) / 2 / height) * visibleHeight,
    };
    // 가까이 비출 때는 받침대의 공이 모두 화면 폭에 들어와야 한다
    const closeDistance = (ballsWidth: number) => Math.max(4.4, (ballsWidth * height) / width) / 2 / Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2));
    // 넓은 화면에서는 왼쪽 글씨가 공에 가리지 않도록 더 넓게 잡는다 (860px는 styles.css의 모바일 기준)
    this.closeDistance = width > 860 ? { 6: closeDistance(7.9), 7: closeDistance(8.6) } : { 6: closeDistance(4.2), 7: closeDistance(4.7) };
  }

  private listenToDrag() {
    const options = { signal: this.listeners.signal };
    let from: number | null = null;
    this.canvas.addEventListener('pointerdown', (e) => { from = e.clientX; this.canvas.setPointerCapture(e.pointerId); }, options);
    this.canvas.addEventListener('pointermove', (e) => {
      if (from !== null) this.yawTarget = MathUtils.clamp(((from - e.clientX) / this.canvas.clientWidth) * 3, -1.1, 1.1);
    }, options);
    const release = () => { from = null; this.yawTarget = 0; };
    this.canvas.addEventListener('pointerup', release, options);
    this.canvas.addEventListener('pointercancel', release, options);
  }
}
