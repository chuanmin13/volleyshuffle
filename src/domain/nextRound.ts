import { DEFAULT_TOLERANCE, DEFAULT_WEIGHTS, type BalanceInput, type Slot } from './balance/types';
import { calculatePoints, type PlayedRound } from './points';
import { TEAM_SIZE, TOTAL_SLOTS, type SlotInput } from './roster';
import type { Gender } from './types';

export const BINDING_MIN = 2;
export const BINDING_MAX = 6;

/** 下一輪的名單與綁定。不足 18 人的部分為補位。 */
export interface NextRoundDraft {
  playerIds: string[];
  bindings: string[][];
}

export interface BalanceSettings {
  lastRoundWeight: number;
  olderRoundWeight: number;
  tolerance: number;
}

export const DEFAULT_SETTINGS: BalanceSettings = {
  lastRoundWeight: DEFAULT_WEIGHTS.lastRound,
  olderRoundWeight: DEFAULT_WEIGHTS.olderRound,
  tolerance: DEFAULT_TOLERANCE,
};

type BoundSlot = Pick<SlotInput, 'playerId' | 'bindGroup'>;

/** 沿用某一輪的名單和綁定。 */
export function createDraft(slots: BoundSlot[]): NextRoundDraft {
  const groups = new Map<number, string[]>();
  const playerIds: string[] = [];
  for (const { playerId, bindGroup } of slots) {
    if (playerId === null) continue;
    playerIds.push(playerId);
    if (bindGroup !== null) {
      groups.set(bindGroup, [...(groups.get(bindGroup) ?? []), playerId]);
    }
  }
  return { playerIds, bindings: [...groups.values()].filter((g) => g.length >= BINDING_MIN) };
}

/** 讀回存在手機裡的草稿；格式不對時回傳 null。 */
export function parseDraft(text: string | null): NextRoundDraft | null {
  try {
    const value = JSON.parse(text ?? 'null') as Partial<NextRoundDraft> | null;
    const isIds = (ids: unknown): ids is string[] =>
      Array.isArray(ids) && ids.every((id) => typeof id === 'string');
    if (!value || !isIds(value.playerIds) || !Array.isArray(value.bindings)) return null;
    const empty: NextRoundDraft = { playerIds: [], bindings: [] };
    const withPlayers = value.playerIds.reduce(includePlayer, empty);
    return value.bindings.filter(isIds).reduce(addBinding, withPlayers);
  } catch {
    return null;
  }
}

/** 移出名單，同時移出綁定；綁定只剩 1 人時解除。 */
export function dropPlayer(draft: NextRoundDraft, playerId: string): NextRoundDraft {
  return {
    playerIds: draft.playerIds.filter((id) => id !== playerId),
    bindings: draft.bindings
      .map((group) => group.filter((id) => id !== playerId))
      .filter((group) => group.length >= BINDING_MIN),
  };
}

export function includePlayer(draft: NextRoundDraft, playerId: string): NextRoundDraft {
  if (draft.playerIds.length >= TOTAL_SLOTS || draft.playerIds.includes(playerId)) return draft;
  return { ...draft, playerIds: [...draft.playerIds, playerId] };
}

export function addBinding(draft: NextRoundDraft, playerIds: string[]): NextRoundDraft {
  const bound = new Set(draft.bindings.flat());
  const isValid =
    playerIds.length >= BINDING_MIN &&
    playerIds.length <= BINDING_MAX &&
    playerIds.every((id) => draft.playerIds.includes(id) && !bound.has(id));
  return isValid ? { ...draft, bindings: [...draft.bindings, playerIds] } : draft;
}

export function removeBinding(draft: NextRoundDraft, index: number): NextRoundDraft {
  return { ...draft, bindings: draft.bindings.filter((_, i) => i !== index) };
}

export function createBalanceInput(
  draft: NextRoundDraft,
  genders: Map<string, Gender>,
  rounds: PlayedRound[],
  settings: BalanceSettings,
): BalanceInput {
  const points = new Map(calculatePoints(rounds).map((player) => [player.playerId, player]));
  const groupOf = (playerId: string) => {
    const index = draft.bindings.findIndex((group) => group.includes(playerId));
    return index === -1 ? null : index + 1;
  };
  const slots = Array.from({ length: TOTAL_SLOTS }, (_, index): Slot => {
    const playerId = draft.playerIds[index] ?? null;
    const player = playerId === null ? undefined : points.get(playerId);
    return {
      playerId,
      gender: playerId === null ? null : (genders.get(playerId) ?? null),
      points: player?.points ?? 0,
      setsPlayed: player?.setsPlayed ?? 0,
      bindGroup: playerId === null ? null : groupOf(playerId),
    };
  });
  return {
    slots,
    history: rounds.map(({ teams }) => [teams.A, teams.B, teams.C]),
    completedSets: rounds.length * 2,
    weights: { lastRound: settings.lastRoundWeight, olderRound: settings.olderRoundWeight },
    tolerance: settings.tolerance,
  };
}

/** 分隊結果轉成要存進資料庫的 18 個位置。 */
export function teamsToSlots(teams: BoundSlot[][]): SlotInput[] {
  return teams.flatMap((team, t) =>
    team.map(({ playerId, bindGroup }, i) => ({
      slotNo: t * TEAM_SIZE + i + 1,
      draftTeam: t + 1,
      playerId,
      bindGroup,
    })),
  );
}

/** 女生人數沒有平均分配時，回傳各隊人數。 */
export function getUnevenFemales(teams: { gender: Gender | null }[][]): number[] | null {
  const counts = teams.map((team) => team.filter((slot) => slot.gender === 'F').length);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const isEven = Math.max(...counts) - Math.min(...counts) <= (total % teams.length === 0 ? 0 : 1);
  return isEven ? null : counts;
}
