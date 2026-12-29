import { useState } from 'react';
import { searchPlayers } from '../../domain/player';
import { TOTAL_SLOTS } from '../../domain/roster';
import { formatDate } from '../../shared/lib/date';
import { Button } from '../../shared/ui/Button';
import { ConfirmPanel } from '../../shared/ui/ConfirmPanel';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { TextField } from '../../shared/ui/TextField';
import { AddPlayerPanel } from '../players/AddPlayerPanel';
import { PLAYER_GRID, PlayerCard } from '../players/PlayerCard';
import {
  useAddPlayerMutation,
  type Player,
  type PlayerInput,
} from '../players/playersApi';
import { useCancelGameMutation, useGetLastPlayerIdsQuery } from './gamesApi';
import { useGame } from './useGame';

interface PickPlayersProps {
  /** 球員名冊裡的所有人。 */
  players: Player[];
  /** 這次要打球的人，依選取順序。 */
  picked: string[];
  onChange: (picked: string[]) => void;
  onNext: () => void;
  onCancelled: () => void;
}

/** 開活動第一步：從球員名冊選出這次要打球的人。 */
export function PickPlayers({
  players,
  picked,
  onChange,
  onNext,
  onCancelled,
}: PickPlayersProps) {
  const { group, game } = useGame();
  const { data: lastIds = [] } = useGetLastPlayerIdsQuery(group.id);
  const [createPlayer] = useAddPlayerMutation();
  const [cancelGame, cancelState] = useCancelGameMutation();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [confirming, setConfirming] = useState<'next' | 'cancel' | null>(null);

  const keyword = search.trim();
  // 上次有來的人排前面，其餘維持姓名順序。
  const wasHere = (player: Player) => Number(lastIds.includes(player.id));
  const matched = searchPlayers(players, keyword).toSorted(
    (a, b) => wasHere(b) - wasHere(a),
  );
  const missing = TOTAL_SLOTS - picked.length;

  function change(next: string[]) {
    onChange(next);
    setNotice('');
    setConfirming(null);
  }

  function toggle(playerId: string) {
    if (picked.includes(playerId)) change(picked.filter((id) => id !== playerId));
    else if (missing === 0) setNotice(`已經選滿 ${TOTAL_SLOTS} 人，先取消一位再選`);
    else {
      change([...picked, playerId]);
      // 選到後清空，方便接著找下一位。
      setSearch('');
    }
  }

  async function handleCreate(input: PlayerInput) {
    const result = await createPlayer({ groupId: group.id, ...input });
    if (result.error) return result.error.message ?? '新增失敗';
    if (missing > 0) change([...picked, result.data.id]);
    else setNotice('已加入球員名冊。這次已經選滿，先取消一位才能選他');
    return '';
  }

  function handleNext() {
    if (picked.length === 0) setNotice('請先選球員');
    else if (missing > 0) setConfirming('next');
    else onNext();
  }

  async function handleCancel() {
    const result = await cancelGame(game.id);
    if (!result.error) onCancelled();
  }

  return (
    <main className="mx-auto flex max-w-[1000px] flex-col gap-5 px-4 pt-4 sm:px-6">
      <p className="text-[15px]">
        第 {game.gameNo} 次活動，{formatDate(game.playDate)}。
      </p>
      {players.length > 0 && (
        <TextField
          label="搜尋球員"
          type="search"
          autoComplete="off"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {matched.length > 0 && (
        <section aria-label="球員名冊">
          <ul className={PLAYER_GRID}>
            {matched.map((player) => {
              const index = picked.indexOf(player.id);
              return (
                <li key={player.id} className="flex">
                  <PlayerCard
                    player={player}
                    order={index === -1 ? null : index + 1}
                    onClick={() => toggle(player.id)}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {keyword && matched.length === 0 && <p>找不到「{keyword}」，可以在下面新增。</p>}
      <AddPlayerPanel
        isDefaultOpen={players.length === 0}
        submitLabel="新增並選取"
        onSubmit={handleCreate}
      />

      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 border-t border-line/40 bg-ink px-4 py-3 sm:-mx-6 sm:px-6">
        <p aria-live="polite" className="text-sm font-bold empty:hidden">
          {notice}
        </p>
        {confirming === 'next' ? (
          <ConfirmPanel
            message={`還少 ${missing} 人，會以補位上場。要繼續嗎？`}
            cancelLabel="繼續選"
            confirmLabel="下一步"
            onCancel={() => setConfirming(null)}
            onConfirm={onNext}
          />
        ) : (
          <Button variant={missing === 0 ? 'primary' : 'secondary'} onClick={handleNext}>
            {missing === 0
              ? '下一步，排第一輪名單'
              : `已選 ${picked.length} / ${TOTAL_SLOTS}`}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3 pb-6">
        {cancelState.error && <ErrorPanel error={cancelState.error} />}
        {confirming === 'cancel' ? (
          <ConfirmPanel
            message="取消後，這次活動和選好的名單會刪除。球員名冊不受影響。"
            cancelLabel="保留活動"
            confirmLabel="取消活動"
            isPending={cancelState.isLoading}
            onCancel={() => setConfirming(null)}
            onConfirm={handleCancel}
          />
        ) : (
          <button
            type="button"
            onClick={() => setConfirming('cancel')}
            className="min-h-11 self-center px-4 font-bold underline underline-offset-4"
          >
            取消這次活動
          </button>
        )}
      </div>
    </main>
  );
}
