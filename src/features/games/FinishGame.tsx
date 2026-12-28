import { useState } from 'react';
import { useNavigate } from 'react-router';
import { ConfirmPanel } from '../../shared/ui/ConfirmPanel';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { useFinishGameMutation } from './gamesApi';
import { useGame } from './useGame';

/** 結束活動的按鈕，會先說明哪些內容不會計分或保留。 */
export function FinishGame() {
  const { group, game, rounds } = useGame();
  const navigate = useNavigate();
  const [finishGame, { isLoading, error }] = useFinishGameMutation();
  const [isConfirming, setIsConfirming] = useState(false);

  const missing = rounds
    .filter((round) => round.status !== 'drawing')
    .reduce((total, round) => total + round.scores.filter((score) => !score).length, 0);
  const drawing = rounds.find((round) => round.status === 'drawing');
  const notes = [
    missing > 0 && `還有 ${missing} 局沒填比分，不會計分。`,
    drawing && `第 ${drawing.roundNo} 輪還沒開打，不會保留。`,
  ].filter(Boolean);

  async function handleFinish() {
    const result = await finishGame(game.id);
    if (!result.error) navigate(`/g/${group.slug}/${game.gameNo}/summary`);
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <ErrorPanel error={error} />}
      {isConfirming ? (
        <ConfirmPanel
          message={`${notes.join('')}結束後比分會鎖定，之後可以重新開啟。`}
          confirmLabel="結束活動"
          cancelLabel="繼續活動"
          isPending={isLoading}
          onCancel={() => setIsConfirming(false)}
          onConfirm={handleFinish}
        />
      ) : (
        <button
          type="button"
          onClick={() => setIsConfirming(true)}
          className="min-h-11 self-center px-4 font-bold underline underline-offset-4"
        >
          結束活動
        </button>
      )}
    </div>
  );
}
