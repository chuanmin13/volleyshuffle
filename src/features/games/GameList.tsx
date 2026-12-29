import { Link } from 'react-router';
import { GameMeta } from './GameMeta';
import type { Game } from './gamesApi';

/** 已結束的活動，點進去看總積分。場首頁和歷史活動頁共用。 */
export function GameList({ games, slug }: { games: Game[]; slug: string }) {
  return (
    <ul className="flex flex-col gap-2">
      {games.map((game) => (
        <li key={game.id}>
          <Link
            to={`/g/${slug}/${game.gameNo}/summary`}
            className="flex min-h-13 items-center bg-panel px-4"
          >
            <GameMeta game={game} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
