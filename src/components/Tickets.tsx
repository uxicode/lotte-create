import { gameLabel } from '../lib/format.ts';
import { Ball } from './Ball.tsx';

export function Tickets({ games, bonus, className }: { games: number[][]; bonus?: number; className: string }) {
  return (
    <ol className={`tickets ${className}${bonus === undefined ? '' : ' with-bonus'}`}>
      {games.map((game, i) => (
        <li key={i} className="glass" style={{ animationDelay: `${i * 60}ms` }}>
          {bonus === undefined && <b>{gameLabel(i)}</b>}
          {game.map((n) => <Ball key={n} n={n} />)}
          {bonus !== undefined && <><i className="plus" role="img" aria-label="보너스">+</i><Ball n={bonus} /></>}
        </li>
      ))}
    </ol>
  );
}
