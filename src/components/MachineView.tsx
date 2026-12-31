import { useEffect, useEffectEvent, useRef } from 'react';
import type { LottoMachine, MachineEvents } from '../scene/LottoMachine.ts';

const FONT_WAIT = 1500;

interface Props extends MachineEvents {
  games: number[][];
  bonus?: number;
  running: boolean;
  speed: number;
  visible: boolean;
  onReady: () => void;
  /** 3D를 지원하지 않는 환경 */
  onUnsupported: () => void;
}

export function MachineView({ games, bonus, running, speed, visible, ...events }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const machine = useRef<LottoMachine | null>(null);
  const onGameStart = useEffectEvent(events.onGameStart);
  const onBall = useEffectEvent(events.onBall);
  const onFinish = useEffectEvent(events.onFinish);
  const onUnsupported = useEffectEvent(events.onUnsupported);
  const onReady = useEffectEvent((created: LottoMachine) => {
    created.load(games, bonus);
    created.speed = speed;
    created.setVisible(visible);
    events.onReady();
  });

  useEffect(() => {
    let cancelled = false;
    const font = document.fonts.load('700 116px "Pretendard Variable"', '0123456789').catch(() => []);
    const timeout = new Promise((resolve) => setTimeout(resolve, FONT_WAIT));
    Promise.all([import('../scene/LottoMachine.ts'), Promise.race([font, timeout])]).then(([scene]) => {
      if (cancelled || !canvas.current) return;
      machine.current = new scene.LottoMachine(canvas.current, {
        onGameStart: (game) => onGameStart(game),
        onBall: (game, n) => onBall(game, n),
        onFinish: () => onFinish(),
      });
      onReady(machine.current);
    }).catch((error) => {
      console.error(error);
      if (!cancelled) onUnsupported();
    });
    return () => {
      cancelled = true;
      machine.current?.dispose();
      machine.current = null;
    };
  }, []);

  useEffect(() => { machine.current?.load(games, bonus); }, [games, bonus]);
  useEffect(() => {
    machine.current?.fit(); // 추첨 중에는 아래쪽에 번호 줄이 생겨 쓸 수 있는 높이가 달라진다
    if (running) machine.current?.start();
  }, [running]);
  useEffect(() => { if (machine.current) machine.current.speed = speed; }, [speed]);
  useEffect(() => { machine.current?.setVisible(visible); }, [visible]);

  return <canvas ref={canvas} className="machine" role="img" aria-label="공 45개가 섞이고 있는 3D 로또 추첨기" />;
}
