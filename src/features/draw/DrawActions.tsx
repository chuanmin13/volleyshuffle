import { useState, type ReactNode } from 'react';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { ConfirmPanel } from '../../shared/ui/ConfirmPanel';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import {
  useConfirmDrawMutation,
  useResetDrawMutation,
  type Round,
} from '../games/gamesApi';
import { useGame } from '../games/useGame';

interface DrawActionsProps {
  round: Round;
  drawn: number;
  total: number;
  resetMessage: string;
  isBusy: boolean;
  onReset: () => void;
  /** 開始抽之前才出現的其他按鈕。 */
  children?: ReactNode;
}

/** 兩種抽籤方式共用的底部按鈕：進度與確認、重抽，以及開始前的調整。 */
export function DrawActions({
  round,
  drawn,
  total,
  resetMessage,
  isBusy,
  onReset,
  children,
}: DrawActionsProps) {
  const { group, game } = useGame();
  const [resetDraw, resetState] = useResetDrawMutation();
  const [confirmDraw, confirmState] = useConfirmDrawMutation();
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const isComplete = drawn === total;
  const isPending = isBusy || resetState.isLoading || confirmState.isLoading;
  const error = resetState.error ?? confirmState.error;

  async function handleReset() {
    const result = await resetDraw(round.id);
    setIsConfirmingReset(false);
    if (!result.error) onReset();
  }

  return (
    <div className="flex w-full flex-col gap-3 sm:mx-auto sm:max-w-md">
      {error && <ErrorPanel error={error} />}
      {isConfirmingReset ? (
        <ConfirmPanel
          message={resetMessage}
          confirmLabel="重抽"
          isPending={resetState.isLoading}
          onCancel={() => setIsConfirmingReset(false)}
          onConfirm={handleReset}
        />
      ) : (
        <div className="flex gap-3">
          {isComplete ? (
            <Button
              onClick={() => confirmDraw({ gameId: game.id, roundId: round.id })}
              disabled={isPending}
              className="flex-1"
            >
              確認隊伍
            </Button>
          ) : (
            <p className="flex min-h-13 flex-1 items-center justify-center bg-panel font-bold">
              已抽 {drawn} / {total}
            </p>
          )}
          {drawn > 0 && (
            <Button
              variant="secondary"
              onClick={() => setIsConfirmingReset(true)}
              disabled={isPending}
              className="text-sm"
            >
              重抽
            </Button>
          )}
        </div>
      )}
      {drawn === 0 && (
        <div className="grid grid-cols-2 gap-3">
          {children}
          <ButtonLink
            to={`/g/${group.slug}/${game.gameNo}/r/${round.roundNo}/prepare`}
            variant="secondary"
            className="col-span-2"
          >
            回去調整名單和綁定
          </ButtonLink>
        </div>
      )}
    </div>
  );
}
