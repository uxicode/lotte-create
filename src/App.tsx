import { useState } from 'react';
import { DrawnGames } from './components/DrawnGames.tsx';
import { FrequencyChart } from './components/FrequencyChart.tsx';
import { GeneratorForm } from './components/GeneratorForm.tsx';
import { MachineView } from './components/MachineView.tsx';
import { PastRounds } from './components/PastRounds.tsx';
import { RandomnessReport } from './components/RandomnessReport.tsx';
import { Sheet } from './components/Sheet.tsx';
import { StageTitle, type Stage } from './components/StageTitle.tsx';
import { Tickets } from './components/Tickets.tsx';
import { draws, numberFrequency, simulations, tests } from './data/index.ts';
import { copyText, createDraw, createReplay, type LottoDraw, type Replay } from './lib/draw.ts';
import type { Draw, GenerateOptions } from './lib/lotto.ts';
import { playPop } from './lib/sound.ts';

const SPEEDS = [1, 2, 4];

export function App() {
  const [options, setOptions] = useState<GenerateOptions>({ weights: numberFrequency });
  const [show, setShow] = useState<LottoDraw | Replay>(() => createDraw(options));
  const [stage, setStage] = useState<Stage>({ phase: 'intro' });
  const [machine, setMachine] = useState<'loading' | 'ready' | 'unsupported'>('loading');
  const [speed, setSpeed] = useState(1);
  const [sound, setSound] = useState(false);
  const [panel, setPanel] = useState<'past' | 'settings' | 'stats' | null>(null);
  const [copyLabel, setCopyLabel] = useState('번호 복사');
  const { games } = show;
  const round = 'round' in show ? show.round : null;
  const bonus = round?.[3];

  const showResult = () => setStage({ phase: 'result' });
  const start = () => setStage(machine === 'ready' ? { phase: 'draw', game: 0, drawn: [] } : { phase: 'result' });

  const handleBall = (game: number, number: number) => {
    setStage((s) => (s.phase === 'draw' && s.game === game ? { ...s, drawn: [...s.drawn, number] } : s));
    if (sound) playPop(number);
  };

  const present = (next: LottoDraw | Replay) => {
    setShow(next);
    setStage({ phase: 'intro' });
    setCopyLabel('번호 복사');
    setPanel(null);
  };
  const prepare = (next: GenerateOptions) => {
    present(createDraw(next)); // 조건에 맞는 조합이 없으면 여기서 오류가 나고, 기존 번호는 유지된다
    setOptions(next);
  };
  const replay = (selected: Draw) => present(createReplay(selected));
  const applySettings = (next: GenerateOptions): string => {
    try {
      prepare({ ...next, weights: numberFrequency });
      return '';
    } catch (e) {
      return (e as Error).message;
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyText(show));
      setCopyLabel('복사됨');
    } catch {
      setCopyLabel('복사 실패');
    }
  };

  return (
    <div className={`stage ${stage.phase}`}>
      <div className="backdrop" aria-hidden="true"><i /><i /><i /><i /></div>
      {machine !== 'unsupported' && (
        <MachineView games={games} bonus={bonus} running={stage.phase === 'draw'} speed={speed} visible={stage.phase !== 'result' && !panel}
          onReady={() => setMachine('ready')} onUnsupported={() => setMachine('unsupported')}
          onGameStart={(game) => setStage({ phase: 'draw', game, drawn: [] })} onBall={handleBall} onFinish={showResult} />
      )}
      <header>
        <div><h1>로또 번호 생성기</h1><p>1등 확률은 814만분의 1</p></div>
        <nav>
          <button type="button" className="pill glass" aria-pressed={sound} onClick={() => setSound(!sound)}>소리</button>
          <button type="button" className="pill glass" onClick={() => setPanel('past')}>지난 회차</button>
          <button type="button" className="pill glass" onClick={() => setPanel('stats')}>통계</button>
          <button type="button" className="pill glass" onClick={() => setPanel('settings')}>설정</button>
        </nav>
      </header>

      <StageTitle stage={stage} show={show} />
      <main>{stage.phase === 'result' && <Tickets games={games} bonus={bonus} className="final" />}</main>
      {stage.phase === 'draw' && <Tickets games={games.slice(0, stage.game)} className="done-games" />}
      {/* 다음 게임이 시작되면 key가 바뀌어 새 게임 번호로 돌아온다 */}
      {stage.phase === 'draw' && <DrawnGames key={stage.game} games={games} current={stage.game} drawn={stage.drawn} bonus={bonus} />}

      <footer>
        {stage.phase === 'intro' && (
          <>
            <button type="button" className="btn primary" disabled={machine === 'loading'} onClick={start}>{machine === 'loading' ? '추첨기 준비 중' : '추첨 시작'}</button>
            <button type="button" className="btn glass" onClick={showResult}>번호만 보기</button>
          </>
        )}
        {stage.phase === 'draw' && (
          <>
            <div className="speeds glass" role="group" aria-label="재생 속도">
              {SPEEDS.map((s) => <button key={s} type="button" aria-pressed={speed === s} onClick={() => setSpeed(s)}>{s}배속</button>)}
            </div>
            <button type="button" className="btn glass" onClick={showResult}>결과 보기</button>
          </>
        )}
        {stage.phase === 'result' && (
          <>
            <button type="button" className="btn primary" onClick={() => prepare(options)}>{round ? '새 번호 뽑기' : '다시 추첨'}</button>
            {round && <button type="button" className="btn glass" onClick={() => replay(round)}>다시 보기</button>}
            <button type="button" className="btn glass" onClick={copy}>{copyLabel}</button>
          </>
        )}
      </footer>

      <Sheet title="지난 회차" open={panel === 'past'} onClose={() => setPanel(null)}>
        {panel === 'past' && <PastRounds draws={draws} selected={round?.[0]} onSelect={replay} onLeave={() => prepare(options)} />}
      </Sheet>
      <Sheet title="설정" open={panel === 'settings'} onClose={() => setPanel(null)}>
        <GeneratorForm onGenerate={applySettings} />
      </Sheet>
      <Sheet title="통계" wide open={panel === 'stats'} onClose={() => setPanel(null)}>
        <FrequencyChart draws={draws} frequency={numberFrequency} />
        <RandomnessReport tests={tests} simulations={simulations} />
      </Sheet>
    </div>
  );
}
