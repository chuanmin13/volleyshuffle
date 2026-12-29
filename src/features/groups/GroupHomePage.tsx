import { useState } from 'react';
import { getGameName } from '../../domain/gameName';
import { formatDayTitle, getToday } from '../../shared/lib/date';
import { ButtonLink } from '../../shared/ui/Button';
import { Calendar } from '../../shared/ui/Calendar';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { PageHeader } from '../../shared/ui/PageHeader';
import { CreateGameForm } from '../games/CreateGameForm';
import { GameList } from '../games/GameList';
import { useGetGamesQuery, type Game } from '../games/gamesApi';
import { useGetPlayersQuery } from '../players/playersApi';
import { useGroup } from './useGroup';

export function GroupHomePage() {
  const group = useGroup();
  const {
    data: games,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetGamesQuery(group.id);
  const { data: players } = useGetPlayersQuery(group.id);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);

  const openGame = games?.find((game) => game.status !== 'finished');
  const finished = games?.filter((game) => game.status === 'finished') ?? [];
  // 還沒點日期時，停在進行中的活動那天，沒有的話是今天。
  const today = getToday();
  const date = pickedDate ?? openGame?.playDate ?? today;
  const month = pickedMonth ?? date.slice(0, 7);
  const finishedOnDate = finished.filter((game) => game.playDate === date);
  const isOpenOnDate = openGame?.playDate === date;

  return (
    <>
      <PageHeader back={{ to: '/groups', label: '我的場' }} title={group.name} />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-4">
        {isLoading && <p role="status">載入中…</p>}
        {error && <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />}
        {games && (
          <>
            <Calendar
              month={month}
              onMonthChange={setPickedMonth}
              value={date}
              onSelect={setPickedDate}
              marked={new Set(games.map((game) => game.playDate))}
            />
            <section aria-label="選取的日期" className="flex flex-col gap-2">
              <h2 className="text-lg font-black">{formatDayTitle(date)}</h2>
              {finishedOnDate.length > 0 && (
                <GameList games={finishedOnDate} slug={group.slug} />
              )}
              {openGame && isOpenOnDate && <OpenGame game={openGame} slug={group.slug} />}
              {!openGame && date >= today && <CreateGameForm group={group} date={date} />}
              {openGame && !isOpenOnDate && date >= today && (
                <p className="text-[15px]">
                  第 {openGame.gameNo} 次活動結束後，才能開新的。
                </p>
              )}
            </section>
            {openGame && !isOpenOnDate && <OpenGame game={openGame} slug={group.slug} />}
          </>
        )}
        <div className="flex flex-col gap-3">
          <ButtonLink to={`/g/${group.slug}/players`} variant="secondary">
            球員名冊{players && `（${players.length} 人）`}
          </ButtonLink>
          <ButtonLink to={`/g/${group.slug}/history`} variant="secondary">
            歷史活動{games && `（${finished.length} 場）`}
          </ButtonLink>
          <ButtonLink to={`/g/${group.slug}/settings`} variant="secondary">
            管理成員
          </ButtonLink>
        </div>
      </main>
    </>
  );
}

/** 還沒結束的活動，同時最多一個。 */
function OpenGame({ game, slug }: { game: Game; slug: string }) {
  return (
    <section className="bg-panel p-4">
      <h2 className="text-lg font-black">第 {game.gameNo} 次活動</h2>
      <p className="mt-1 text-sm">
        {getGameName(game)}，
        {game.lastRound ? `第 ${game.lastRound.roundNo} 輪` : '正在排第一輪名單'}
      </p>
      <ButtonLink to={`/g/${slug}/${game.gameNo}`} className="mt-4">
        繼續活動
      </ButtonLink>
    </section>
  );
}
