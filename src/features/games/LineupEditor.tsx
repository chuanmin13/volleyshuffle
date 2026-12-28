import { useState, type ReactNode } from 'react';
import {
  clearBindings,
  getBrokenBindings,
  getLoneBindings,
  replaceSlot,
  swapSlots,
} from '../../domain/swap';
import type { TeamLabel } from '../../domain/types';
import { Button } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { PlayerChips } from '../players/PlayerChips';
import { PlayerForm } from '../players/PlayerForm';
import {
  useAddPlayerMutation,
  useGetPlayersQuery,
  type PlayerInput,
} from '../players/playersApi';
import type { RoundSlot } from './gamesApi';
import { SlotGrid } from './SlotGrid';
import { useGame } from './useGame';

interface LineupEditorProps {
  title: string;
  slots: RoundSlot[];
  /** 已抽到的字母，依名單順序；還沒抽籤時不傳。 */
  labels?: (TeamLabel | null)[];
  isSaving: boolean;
  /** 儲存失敗的說明。 */
  error?: { message?: string };
  onSave: (slots: RoundSlot[]) => void;
  onCancel: () => void;
  /** 顯示在儲存按鈕上方的額外選項或說明。 */
  children?: ReactNode;
}

/** 調整三隊名單：兩隊互換、移出離開的人，或換別人上場。抽籤頁和對戰頁共用。 */
export function LineupEditor({
  title,
  slots: initial,
  labels,
  isSaving,
  error,
  onSave,
  onCancel,
  children,
}: LineupEditorProps) {
  const { group } = useGame();
  const { data: players = [] } = useGetPlayersQuery(group.id);
  const [createPlayer] = useAddPlayerMutation();
  const [slots, setSlots] = useState(initial);
  const [pickedNo, setPickedNo] = useState<number | null>(null);

  const picked = slots.find((slot) => slot.slotNo === pickedNo);
  const inLineup = new Set(slots.map((slot) => slot.playerId));
  const available = players.filter(
    (player) => player.isActive && !inLineup.has(player.id),
  );
  const released = [...getBrokenBindings(slots), ...getLoneBindings(slots)];
  const releasedNames = initial
    .filter((slot) => slot.bindGroup !== null && released.includes(slot.bindGroup))
    .map((slot) => slot.name);
  const isChanged = slots.some(
    (slot) =>
      slot.playerId !== initial.find((item) => item.slotNo === slot.slotNo)?.playerId,
  );

  function handlePick(slot: RoundSlot) {
    if (!picked || picked.draftTeam === slot.draftTeam) {
      setPickedNo(slot.slotNo === pickedNo ? null : slot.slotNo);
      return;
    }
    setSlots(swapSlots(slots, picked.slotNo, slot.slotNo));
    setPickedNo(null);
  }

  function handleReplace(person: Pick<RoundSlot, 'playerId' | 'name' | 'gender'>) {
    if (!picked) return;
    setSlots(replaceSlot(slots, picked.slotNo, person));
    setPickedNo(null);
  }

  async function handleCreatePlayer(input: PlayerInput) {
    const result = await createPlayer({ groupId: group.id, ...input });
    if (result.error) return result.error.message ?? '新增失敗';
    handleReplace({
      playerId: result.data.id,
      name: result.data.name,
      gender: result.data.gender,
    });
    return '';
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-black">{title}</h2>
        <p aria-live="polite" className="mt-1 text-[15px]">
          {picked
            ? `已選${picked.name}。點別隊的人可以互換，或在下面選擇。`
            : '先點要調整的人或補位。'}
        </p>
      </div>
      <SlotGrid
        slots={slots}
        labels={labels}
        picked={pickedNo}
        isDisabled={isSaving}
        onPick={handlePick}
      />

      {picked && (
        <section
          aria-label={`調整${picked.name}`}
          className="flex flex-col gap-4 bg-panel p-4"
        >
          {picked.playerId && (
            <Button
              variant="secondary"
              onClick={() =>
                handleReplace({ playerId: null, name: '補位', gender: null })
              }
            >
              {picked.name}離開，改為補位
            </Button>
          )}
          <PlayerChips
            title={picked.playerId ? '換成其他人' : '選一位上場'}
            players={available}
            onPick={(id) => {
              const player = available.find((item) => item.id === id);
              if (player)
                handleReplace({ playerId: id, name: player.name, gender: player.gender });
            }}
          />
          <details>
            <summary className="min-h-11 cursor-pointer py-2 font-bold">新增球員</summary>
            <PlayerForm submitLabel="新增並上場" onSubmit={handleCreatePlayer} />
          </details>
        </section>
      )}

      {releasedNames.length > 0 && (
        <p className="text-sm">這次調整會解除綁定：{releasedNames.join('、')}。</p>
      )}
      {children}

      {error && <ErrorPanel error={error} />}
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <Button variant="secondary" onClick={onCancel} disabled={isSaving}>
          取消
        </Button>
        <Button
          onClick={() => onSave(clearBindings(slots, released))}
          disabled={isSaving || !isChanged}
        >
          {isSaving ? '儲存中…' : '儲存名單'}
        </Button>
      </div>
    </div>
  );
}
