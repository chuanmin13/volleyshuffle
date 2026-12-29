import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useGroup } from '../groups/useGroup';
import { GameList } from './GameList';
import { useGetGamesQuery } from './gamesApi';

/** 所有已結束的活動，由新到舊。 */
export function HistoryPage() {
  const group = useGroup();
  const {
    data: games,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetGamesQuery(group.id);
  const finished = games?.filter((game) => game.status === 'finished') ?? [];

  return (
    <>
      <PageHeader back={{ to: `/g/${group.slug}`, label: group.name }} title="歷史活動" />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-4">
        {isLoading && <p role="status">載入中…</p>}
        {error && <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />}
        {games && finished.length === 0 && <p>還沒有結束的活動。</p>}
        <GameList games={finished} slug={group.slug} />
      </main>
    </>
  );
}
