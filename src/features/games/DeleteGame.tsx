import { useState } from 'react';
import { useNavigate } from 'react-router';
import { getGameName } from '../../domain/gameName';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { useDeleteGameMutation } from './gamesApi';
import { useGame } from './useGame';

/** 刪除已結束的活動，確認後回到場的首頁。 */
export function DeleteGame() {
  const { group, game } = useGame();
  const navigate = useNavigate();
  const [deleteGame, { isLoading, error, reset }] = useDeleteGameMutation();
  const [isOpen, setIsOpen] = useState(false);

  async function handleDelete() {
    const result = await deleteGame(game.id);
    if (!result.error) navigate(`/g/${group.slug}`, { replace: true });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          reset();
          setIsOpen(true);
        }}
        className="min-h-11 self-center px-4 font-bold text-pink underline underline-offset-4"
      >
        刪除活動
      </button>
      {isOpen && (
        <ConfirmDialog
          title="確定要刪除這次活動？"
          confirmLabel="確定刪除"
          isPending={isLoading}
          onCancel={() => setIsOpen(false)}
          onConfirm={handleDelete}
        >
          <p className="flex gap-3 font-bold">
            <span>#{game.gameNo}</span>
            <span className="min-w-0 break-words">{getGameName(game)}</span>
          </p>
          <p>名單、比分和積分都會刪除，無法復原。球員名冊不受影響。</p>
          {error && <ErrorPanel error={error} />}
        </ConfirmDialog>
      )}
    </>
  );
}
