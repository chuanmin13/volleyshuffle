import type { Gender } from '../types';

export interface Slot {
  /** null 代表補位。 */
  playerId: string | null;
  gender: Gender | null;
  points: number;
  setsPlayed: number;
  bindGroup: number | null;
}

export interface BalanceInput {
  /** 固定 18 筆。 */
  slots: Slot[];
  /** [輪][隊][playerId]，由舊到新。 */
  history: string[][][];
  /** 全程出席者已打的局數。 */
  completedSets: number;
  weights: { lastRound: number; olderRound: number };
  /** 綜合分數在最佳值加上此範圍內的組合，都可能被抽中。 */
  tolerance: number;
}

export interface BalanceSuccess {
  ok: true;
  /** 三張名單，抽籤後才有 A/B/C。 */
  teams: Slot[][];
  femaleSpread: number;
  vacancySpread: number;
  pointSpread: number;
  /** 曾經同隊、這次又同隊的對數，不含本輪綁定。 */
  repeatedPairs: number;
  /** 女生因綁定而無法平均分配。 */
  genderLimitedByBinding: boolean;
  /** 可供抽選的組合數。 */
  candidates: number;
  /** 尋找最佳解時檢查的組合數。 */
  evaluated: number;
}

export type BalanceResult =
  | BalanceSuccess
  | { ok: false; reason: 'BINDINGS_DO_NOT_FIT' };

export const DEFAULT_WEIGHTS = { lastRound: 5, olderRound: 2 };
export const DEFAULT_TOLERANCE = 3;
