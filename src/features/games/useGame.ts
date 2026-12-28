import { useOutletContext } from 'react-router';
import type { Group } from '../groups/groupsApi';
import type { Game, Round } from './gamesApi';

export interface GameContext {
  group: Group;
  game: Game;
  rounds: Round[];
  /** 正在重新讀取，畫面上的狀態可能是舊的。 */
  isRefreshing: boolean;
  /** 等最新的輪次資料讀回來，避免存檔後先看到舊名單。 */
  refreshRounds: () => Promise<unknown>;
}

/** 目前網址所屬的活動，只能在 GameLayout 底下使用。 */
export function useGame(): GameContext {
  return useOutletContext<GameContext>();
}
