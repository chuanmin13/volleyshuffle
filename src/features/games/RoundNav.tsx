import { Link } from 'react-router';
import { getRoundPath } from './roundView';
import { useGame } from './useGame';

/** 各輪與總積分之間的切換列。 */
export function RoundNav({ current }: { current: number | 'summary' }) {
  const { group, game, rounds } = useGame();
  const gamePath = `/g/${group.slug}/${game.gameNo}`;
  const items = [
    ...rounds.map((round) => ({
      id: round.roundNo,
      label: `第 ${round.roundNo} 輪`,
      to: getRoundPath(gamePath, round),
    })),
    { id: 'summary', label: '總積分', to: `${gamePath}/summary` },
  ];
  return (
    <nav aria-label="輪次" className="mx-auto max-w-[1200px] px-4 pt-4 sm:px-6">
      <ul className="flex flex-wrap gap-2">
        {items.map(({ id, label, to }) => (
          <li key={id}>
            <Link
              to={to}
              aria-current={id === current ? 'page' : undefined}
              className="flex min-h-11 items-center border border-line/40 px-3 text-sm aria-[current]:border-2 aria-[current]:border-line aria-[current]:bg-line/15 aria-[current]:font-bold"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
