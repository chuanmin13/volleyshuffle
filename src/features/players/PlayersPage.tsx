import { useState } from 'react';
import { searchPlayers } from '../../domain/player';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { PageHeader } from '../../shared/ui/PageHeader';
import { TextField } from '../../shared/ui/TextField';
import { useGroup } from '../groups/useGroup';
import { AddPlayerPanel } from './AddPlayerPanel';
import { PLAYER_GRID, PlayerLink } from './PlayerCard';
import { useAddPlayerMutation, useGetPlayersQuery, type PlayerInput } from './playersApi';

export function PlayersPage() {
  const group = useGroup();
  const {
    data: players,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetPlayersQuery(group.id);
  const [addPlayer] = useAddPlayerMutation();
  const [search, setSearch] = useState('');

  async function handleAdd(input: PlayerInput) {
    const result = await addPlayer({ groupId: group.id, ...input });
    return result.error ? (result.error.message ?? '新增失敗') : '';
  }

  const keyword = search.trim();
  const matched = searchPlayers(players ?? [], keyword);

  return (
    <>
      <PageHeader back={{ to: `/g/${group.slug}`, label: group.name }} title="球員名冊" />
      <main className="mx-auto flex max-w-[1000px] flex-col gap-5 px-4 py-4 sm:px-6">
        {players && (
          <AddPlayerPanel
            isDefaultOpen={players.length === 0}
            submitLabel="新增"
            onSubmit={handleAdd}
          />
        )}
        <section>
          <h2 className="font-black">名冊 {players?.length ?? 0} 人</h2>
          {!!players?.length && (
            <p className="mb-3 text-sm">點名字看歷次積分，或修改資料。</p>
          )}
          {isLoading && <p role="status">載入中…</p>}
          {error && (
            <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />
          )}
          {players?.length === 0 && <p>還沒有球員，先新增常來的人。</p>}
          {!!players?.length && (
            <div className="mb-4">
              <TextField
                label="搜尋球員"
                type="search"
                autoComplete="off"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          )}
          {keyword && matched.length === 0 && <p>找不到「{keyword}」。</p>}
          <ul className={PLAYER_GRID}>
            {matched.map((player) => (
              <li key={player.id} className="flex">
                <PlayerLink
                  player={player}
                  to={`/g/${group.slug}/players/${player.id}`}
                />
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
