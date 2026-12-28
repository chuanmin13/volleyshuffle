import { useState } from 'react';
import { useSaveRoundLineupMutation, type Round, type RoundSlot } from '../games/gamesApi';
import { LineupEditor } from '../games/LineupEditor';
import { useGame } from '../games/useGame';

interface RoundLineupEditorProps {
  round: Round;
  onClose: () => void;
}

const SCOPES = [
  { isWhole: false, label: '從下一局開始', hint: '有人離開或換人。打完的局不變。' },
  { isWhole: true, label: '整輪更正', hint: '名單一開始就排錯。整輪積分會重算。' },
];

/** 對戰中調整名單。已經有比分時，可以選擇從什麼時候算起。 */
export function RoundLineupEditor({ round, onClose }: RoundLineupEditorProps) {
  const { isRefreshing, refreshRounds } = useGame();
  const [saveLineup, { isLoading, error }] = useSaveRoundLineupMutation();
  const isDone = round.status === 'done';
  const hasScores = round.scores.some((score) => score !== null);
  const [isWholeRound, setIsWholeRound] = useState(isDone);

  async function handleSave(slots: RoundSlot[]) {
    const result = await saveLineup({ roundId: round.id, slots, isWholeRound });
    if (result.error) return;
    await refreshRounds();
    onClose();
  }

  return (
    <main className="mx-auto max-w-[1200px] px-4 py-4 sm:px-6">
      <LineupEditor
        title="調整本輪隊伍名單"
        slots={round.teams.flatMap((team) => team.slots)}
        labels={round.teams.map((team) => team.label)}
        isSaving={isLoading || isRefreshing}
        error={error}
        onSave={handleSave}
        onCancel={onClose}
      >
        {isDone && (
          <p className="text-sm">這一輪已經打完，修改會套用到整輪，並重算這一輪的積分。</p>
        )}
        {hasScores && !isDone && (
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 font-bold">從什麼時候算起</legend>
            {SCOPES.map(({ isWhole, label, hint }) => (
              <label
                key={label}
                className="flex cursor-pointer items-start gap-3 border border-line/40 p-3 has-checked:border-2 has-checked:border-line has-checked:bg-line/15 has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-line"
              >
                <input
                  type="radio"
                  name="lineup-scope"
                  className="mt-1 size-4 accent-line"
                  checked={isWholeRound === isWhole}
                  onChange={() => setIsWholeRound(isWhole)}
                />
                <span>
                  <span className="block font-bold">{label}</span>
                  <span className="block text-sm">{hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
      </LineupEditor>
    </main>
  );
}
