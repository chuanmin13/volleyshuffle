import { Outlet, useParams } from 'react-router';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { NotFoundPage } from '../../shared/ui/NotFoundPage';
import { useGroup } from '../groups/useGroup';
import { useGetGamesQuery, useGetRoundsQuery } from './gamesApi';
import type { GameContext } from './useGame';

/** 讀取活動和所有輪次，再交給底下的頁面使用。 */
export function GameLayout() {
  const group = useGroup();
  const { gameNo } = useParams();
  const gamesQuery = useGetGamesQuery(group.id);
  const game = gamesQuery.data?.find((item) => String(item.gameNo) === gameNo);
  const roundsQuery = useGetRoundsQuery(game?.id ?? '', { skip: !game });
  const rounds = game && roundsQuery.currentData;
  const isRefreshing = gamesQuery.isFetching || roundsQuery.isFetching;

  if (game && rounds) {
    const context: GameContext = {
      group,
      game,
      rounds,
      isRefreshing,
      refreshRounds: () => roundsQuery.refetch(),
    };
    return <Outlet context={context} />;
  }
  if (isRefreshing) return <LoadingPage />;
  const failed = gamesQuery.error ? gamesQuery : roundsQuery;
  if (failed.error) {
    return (
      <main className="mx-auto max-w-md p-4">
        <ErrorPanel error={failed.error} onRetry={failed.refetch} />
      </main>
    );
  }
  return <NotFoundPage />;
}
