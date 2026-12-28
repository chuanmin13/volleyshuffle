import type { TeamLabel } from './types';

export type DrawIndex = 0 | 1 | 2;
export const DRAW_INDEXES: DrawIndex[] = [0, 1, 2];

/** 一張名單與一張卡片的連線。 */
export interface DrawLink {
  roster: DrawIndex;
  card: DrawIndex;
  label: TeamLabel;
}

/** 從目前名單往下找下一張還沒抽的名單，找不到則回到最前面；全部抽完為 null。 */
export function getNextRoster(links: DrawLink[], current: DrawIndex): DrawIndex | null {
  const order = [...DRAW_INDEXES.slice(current + 1), ...DRAW_INDEXES.slice(0, current + 1)];
  return order.find((roster) => !links.some((link) => link.roster === roster)) ?? null;
}
