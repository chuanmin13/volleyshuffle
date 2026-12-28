import { calculatePoints, rankPlayers } from '../../domain/points';
import type { Round } from './gamesApi';
import { getGamePlayers, toPlayedRounds } from './roundView';

/** 目前累積積分，由高到低。 */
export function RankingList({ rounds }: { rounds: Round[] }) {
  const players = getGamePlayers(rounds);
  const ranked = rankPlayers(calculatePoints(toPlayedRounds(rounds)));
  return (
    <ol className="grid grid-cols-2 gap-x-6 lg:grid-cols-1">
      {ranked.map(({ playerId, rank, points }) => (
        <li key={playerId} className="flex min-h-9 items-center gap-2 border-t border-line/20 text-[15px]">
          <span className="w-6 text-sm">{rank}</span>
          <span className="flex-1 truncate font-bold">{players.get(playerId)?.name}</span>
          <span className="font-display text-sm">{points}</span>
        </li>
      ))}
    </ol>
  );
}
