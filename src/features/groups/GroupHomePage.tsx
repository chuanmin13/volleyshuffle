import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { formatDate, getToday } from '../../shared/lib/date';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { PageHeader } from '../../shared/ui/PageHeader';
import { TextField } from '../../shared/ui/TextField';
import { GameMeta } from '../games/GameMeta';
import { useCreateGameMutation, useGetGamesQuery } from '../games/gamesApi';
import { useGetPlayersQuery } from '../players/playersApi';
import { useGroup } from './useGroup';

export function GroupHomePage() {
  const group = useGroup();
  const navigate = useNavigate();
  const { data: games, error, isLoading, isFetching, refetch } = useGetGamesQuery(group.id);
  const { data: players } = useGetPlayersQuery(group.id);
  const [createGame, { isLoading: isCreating, error: createError }] = useCreateGameMutation();
  const [date, setDate] = useState(getToday);
  const [dateError, setDateError] = useState('');

  const openGame = games?.find((game) => game.status !== 'finished');
  const finished = games?.filter((game) => game.status === 'finished') ?? [];
  const activePlayers = players?.filter((player) => player.isActive).length;

  async function handleCreate(event: SubmitEvent) {
    event.preventDefault();
    if (!date) {
      setDateError('請選擇日期');
      return;
    }
    const result = await createGame({ groupId: group.id, date });
    if (result.data) navigate(`/g/${group.slug}/${result.data}/setup`);
  }

  return (
    <>
      <PageHeader back={{ to: '/groups', label: '我的場' }} title={group.name} />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
        {isLoading && <p role="status">載入中…</p>}
        {error && <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />}
        {openGame && (
          <section className="bg-panel p-4">
            <h2 className="text-lg font-black">第 {openGame.gameNo} 次活動</h2>
            <p className="mt-1 text-sm">
              {formatDate(openGame.playDate)}，
              {openGame.lastRound ? `第 ${openGame.lastRound.roundNo} 輪` : '正在排第一輪名單'}
            </p>
            <ButtonLink to={`/g/${group.slug}/${openGame.gameNo}`} className="mt-4">
              繼續活動
            </ButtonLink>
          </section>
        )}
        {games && !openGame && (
          <form onSubmit={handleCreate} noValidate className="flex flex-col gap-3 bg-panel p-4">
            <h2 className="text-lg font-black">開新活動</h2>
            <TextField
              label="日期"
              type="date"
              value={date}
              error={dateError}
              onChange={(event) => {
                setDate(event.target.value);
                setDateError('');
              }}
            />
            {createError && <ErrorPanel error={createError} />}
            <Button type="submit" disabled={isCreating}>
              {isCreating ? '建立中…' : '開新活動'}
            </Button>
          </form>
        )}
        <ButtonLink to={`/g/${group.slug}/players`} variant="secondary">
          常用球員{activePlayers === undefined ? '' : `（${activePlayers} 人）`}
        </ButtonLink>
        <ButtonLink to={`/g/${group.slug}/settings`} variant="secondary" className="-mt-3">
          管理成員
        </ButtonLink>
        {finished.length > 0 && (
          <section>
            <h2 className="mb-2 text-lg font-black">歷史活動</h2>
            <ul className="flex flex-col gap-2">
              {finished.map((game) => (
                <li key={game.id}>
                  <Link
                    to={`/g/${group.slug}/${game.gameNo}/summary`}
                    className="flex min-h-13 items-center bg-panel px-4"
                  >
                    <GameMeta game={game} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
