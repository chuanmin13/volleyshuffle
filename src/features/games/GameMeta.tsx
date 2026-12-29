import { getGameName } from '../../domain/gameName';
import type { Game } from './gamesApi';

const STATUS_LABELS: Record<Game['status'], string> = {
  setup: '準備中',
  active: '進行中',
  finished: '已結束',
};

interface GameMetaProps {
  game: Game;
  /** 在最右邊標示狀態。歷史活動都已結束，不需要標。 */
  showStatus?: boolean;
}

/** 活動的編號和名稱。總積分頁和歷史活動共用。 */
export function GameMeta({ game, showStatus = false }: GameMetaProps) {
  return (
    <span className="flex w-full items-center gap-3">
      <span className="font-bold">#{game.gameNo}</span>
      <span className="min-w-0 py-1 text-[15px] leading-5 break-words">
        {getGameName(game)}
      </span>
      {showStatus && (
        <span className="ml-auto shrink-0 border border-line/40 px-2 py-0.5 text-[13px]">
          {STATUS_LABELS[game.status]}
        </span>
      )}
    </span>
  );
}
