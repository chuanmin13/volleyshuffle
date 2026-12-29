import { useStoredState } from '../../shared/lib/useStoredState';

/** team：三張名單各抽一個字母；player：每個人抽自己的卡。 */
export type DrawMode = 'team' | 'player';

/** 這支手機上次用的抽籤方式，下一輪沿用。 */
export function useDrawMode(groupId: string) {
  const { value, update } = useStoredState<DrawMode>(
    `volleyshuffle:draw-mode:${groupId}`,
    (text) => (text === '"player"' ? 'player' : 'team'),
  );
  return { mode: value, changeMode: update };
}
