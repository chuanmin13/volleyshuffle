import { useState } from 'react';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { GenderDot } from '../../shared/ui/GenderDot';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useGroup } from '../groups/useGroup';
import { PlayerForm } from './PlayerForm';
import {
  useAddPlayerMutation,
  useGetPlayersQuery,
  useUpdatePlayerMutation,
  type Player,
  type PlayerInput,
} from './playersApi';

const ROW_BUTTON = 'min-h-10 px-3 text-sm font-bold';
const EDIT_BUTTON = `${ROW_BUTTON} border border-line/40`;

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
  const [updatePlayer, { error: updateError }] = useUpdatePlayerMutation();
  const [editingId, setEditingId] = useState<string | null>(null);

  async function handleAdd(input: PlayerInput) {
    const result = await addPlayer({ groupId: group.id, ...input });
    return result.error ? (result.error.message ?? '新增失敗') : '';
  }

  async function handleEdit(player: Player, input: PlayerInput) {
    const result = await updatePlayer({ ...player, ...input });
    if (result.error) return result.error.message ?? '儲存失敗';
    setEditingId(null);
    return '';
  }

  const active = players?.filter((player) => player.isActive) ?? [];
  const removed = players?.filter((player) => !player.isActive) ?? [];

  return (
    <>
      <PageHeader
        back={{ to: `/g/${group.slug}`, label: group.name }}
        title="常用球員"
        isCompact
      />
      <main className="mx-auto grid max-w-[1000px] items-start gap-8 px-4 py-6 md:grid-cols-[320px_minmax(0,1fr)]">
        <section>
          <h2 className="mb-3 text-lg font-black">新增球員</h2>
          <PlayerForm submitLabel="新增" onSubmit={handleAdd} />
        </section>
        <section>
          <h2 className="mb-3 text-lg font-black">名單 {active.length} 人</h2>
          {isLoading && <p role="status">載入中…</p>}
          {error && (
            <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />
          )}
          {updateError && !editingId && <ErrorPanel error={updateError} />}
          {players && active.length === 0 && <p>還沒有球員，先新增常來的人。</p>}
          <ul className="flex flex-col gap-2">
            {active.map((player) => (
              <li key={player.id} className="bg-panel px-4 py-1">
                {editingId === player.id ? (
                  <div className="py-3">
                    <PlayerForm
                      initial={player}
                      submitLabel="儲存"
                      onSubmit={(input) => handleEdit(player, input)}
                      onCancel={() => setEditingId(null)}
                    />
                  </div>
                ) : (
                  <div className="flex min-h-12 items-center gap-3">
                    <GenderDot gender={player.gender} />
                    <span className="flex-1 font-bold break-all">{player.name}</span>
                    <span aria-hidden="true" className="text-sm">
                      {player.gender === 'F' ? '女' : '男'}
                    </span>
                    <button
                      type="button"
                      className={EDIT_BUTTON}
                      aria-label={`修改 ${player.name}`}
                      onClick={() => setEditingId(player.id)}
                    >
                      修改
                    </button>
                    <button
                      type="button"
                      className={`${ROW_BUTTON} -mr-3 text-pink`}
                      aria-label={`移出 ${player.name}`}
                      onClick={() => updatePlayer({ ...player, isActive: false })}
                    >
                      移出
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {removed.length > 0 && (
            <details className="mt-6">
              <summary className="min-h-11 cursor-pointer py-2 font-bold">
                已移出 {removed.length} 人（歷史紀錄仍保留）
              </summary>
              <ul className="flex flex-col gap-2">
                {removed.map((player) => (
                  <li
                    key={player.id}
                    className="flex min-h-14 items-center gap-3 bg-panel px-4"
                  >
                    <GenderDot gender={player.gender} />
                    <span className="flex-1 break-all">{player.name}</span>
                    <button
                      type="button"
                      className={EDIT_BUTTON}
                      aria-label={`恢復 ${player.name}`}
                      onClick={() => updatePlayer({ ...player, isActive: true })}
                    >
                      恢復
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </main>
    </>
  );
}
