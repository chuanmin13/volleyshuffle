import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { getGameName } from '../../domain/gameName';
import { Button } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { NotFoundPage } from '../../shared/ui/NotFoundPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useGroup } from '../groups/useGroup';
import { HistoryTable } from './HistoryTable';
import { useGetPlayerHistoryQuery } from './historyApi';
import { PlayerForm } from './PlayerForm';
import {
  useGetPlayersQuery,
  useUpdatePlayerMutation,
  type Player,
  type PlayerInput,
} from './playersApi';

/** 球員詳細頁：歷次積分、平均，以及修改資料。 */
export function PlayerPage() {
  const group = useGroup();
  const { playerId } = useParams();
  const { data: players, error, refetch } = useGetPlayersQuery(group.id);
  const player = players?.find((item) => item.id === playerId);

  if (player) return <PlayerDetail key={player.id} player={player} />;
  if (players) return <NotFoundPage />;
  if (!error) return <LoadingPage />;
  return (
    <main className="mx-auto max-w-md p-4">
      <ErrorPanel error={error} onRetry={refetch} />
    </main>
  );
}

function PlayerDetail({ player }: { player: Player }) {
  const group = useGroup();
  const {
    data: history,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetPlayerHistoryQuery(player.id, { refetchOnMountOrArgChange: true });
  const [updatePlayer] = useUpdatePlayerMutation();
  const [isEditing, setIsEditing] = useState(false);

  async function handleEdit(input: PlayerInput) {
    const result = await updatePlayer({ ...player, ...input });
    if (result.error) return result.error.message ?? '儲存失敗';
    setIsEditing(false);
    return '';
  }

  return (
    <>
      <PageHeader
        back={{ to: `/g/${group.slug}/players`, label: '球員名冊' }}
        title={player.name}
      />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-4">
        {isLoading && <p role="status">載入中…</p>}
        {error && <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />}
        {history && (
          <>
            <dl className="grid grid-cols-2 gap-2">
              <Stat
                label="平均每次"
                value={history.average?.toFixed(1) ?? '–'}
                unit="分"
              />
              <Stat label="參加活動" value={String(history.finishedCount)} unit="次" />
            </dl>
            {history.records.length === 0 ? (
              <p>還沒有參加過活動。</p>
            ) : (
              <HistoryTable
                records={history.records}
                renderGame={(record) => (
                  <Link
                    to={`/g/${group.slug}/${record.gameNo}/summary`}
                    className="flex min-h-11 flex-wrap items-center gap-x-2 py-1 leading-5"
                  >
                    <span className="font-bold">#{record.gameNo}</span>
                    <span className="font-medium underline underline-offset-4">
                      {getGameName(record)}
                    </span>
                    {!record.isFinished && <span className="text-[13px]">進行中</span>}
                  </Link>
                )}
              />
            )}
            {history.records.some((record) => !record.isFinished) && (
              <p className="text-sm">進行中的活動還沒算進平均和次數。</p>
            )}
          </>
        )}

        {isEditing ? (
          <section aria-label="修改資料" className="bg-panel p-4">
            <PlayerForm
              initial={player}
              submitLabel="儲存"
              onSubmit={handleEdit}
              onCancel={() => setIsEditing(false)}
            />
          </section>
        ) : (
          <Button variant="secondary" onClick={() => setIsEditing(true)}>
            修改姓名或性別
          </Button>
        )}
      </main>
    </>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="bg-panel px-4 py-3">
      <dt className="text-[13px]">{label}</dt>
      <dd className="flex items-baseline gap-1.5">
        <span className="font-display text-2xl">{value}</span>
        <span className="text-[13px]">{unit}</span>
      </dd>
    </div>
  );
}
