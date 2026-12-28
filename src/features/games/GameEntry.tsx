import { Navigate } from 'react-router';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { getRoundPath } from './roundView';
import { useGame } from './useGame';

/** 依活動狀態前往目前的步驟。 */
export function GameEntry() {
  const { group, game, rounds, isRefreshing } = useGame();
  const gamePath = `/g/${group.slug}/${game.gameNo}`;
  const last = rounds.at(-1);
  if (game.status === 'setup') return <Navigate to={`${gamePath}/setup`} replace />;
  if (game.status === 'finished') return <Navigate to={`${gamePath}/summary`} replace />;
  if (last) return <Navigate to={getRoundPath(gamePath, last)} replace />;
  return isRefreshing ? <LoadingPage /> : <Navigate to={`/g/${group.slug}`} replace />;
}
