import type { TeamLabel } from './types';

export const TEAM_SIZE = 6;
export const TOTAL_SLOTS = 18;

/** 第一輪名單：各隊的球員 ID，依加入順序排列。 */
export type RosterDraft = Record<TeamLabel, string[]>;

/** 送到資料庫的 18 個位置，沒有球員的位置為補位。 */
export interface SlotInput {
  slotNo: number;
  draftTeam: number;
  playerId: string | null;
  bindGroup: number | null;
}

const LABELS: TeamLabel[] = ['A', 'B', 'C'];

export const EMPTY_ROSTER: RosterDraft = { A: [], B: [], C: [] };

export function countPlayers(roster: RosterDraft): number {
  return LABELS.reduce((total, label) => total + roster[label].length, 0);
}

export function removePlayer(roster: RosterDraft, playerId: string): RosterDraft {
  const without = (label: TeamLabel) => roster[label].filter((id) => id !== playerId);
  return { A: without('A'), B: without('B'), C: without('C') };
}

/** 加入球員；已在其他隊時會換隊，隊伍已滿則不變。 */
export function addPlayer(
  roster: RosterDraft,
  label: TeamLabel,
  playerId: string,
): RosterDraft {
  if (roster[label].includes(playerId) || roster[label].length >= TEAM_SIZE)
    return roster;
  const next = removePlayer(roster, playerId);
  return { ...next, [label]: [...next[label], playerId] };
}

/** 目前的隊伍還沒滿就留著，滿了則跳到下一個未滿的隊伍。 */
export function getOpenTeam(roster: RosterDraft, current: TeamLabel): TeamLabel {
  const start = LABELS.indexOf(current);
  const order = [...LABELS.slice(start), ...LABELS.slice(0, start)];
  return order.find((label) => roster[label].length < TEAM_SIZE) ?? current;
}

/** 只剩一隊沒滿時，把還沒排的人依序帶入那一隊。 */
export function fillLastTeam(roster: RosterDraft, playerIds: string[]): RosterDraft {
  const open = LABELS.filter((label) => roster[label].length < TEAM_SIZE);
  if (open.length !== 1) return roster;
  const assigned = new Set(LABELS.flatMap((label) => roster[label]));
  const rest = playerIds.filter((id) => !assigned.has(id));
  return { ...roster, [open[0]]: [...roster[open[0]], ...rest].slice(0, TEAM_SIZE) };
}

/** 讀回這次要打球的人，依選取順序；還沒選過為 null。 */
export function parsePicked(text: string | null): string[] | null {
  try {
    const value: unknown = JSON.parse(text ?? 'null');
    if (!Array.isArray(value)) return null;
    const ids = value.filter((id): id is string => typeof id === 'string');
    return [...new Set(ids)].slice(0, TOTAL_SLOTS);
  } catch {
    return null;
  }
}

/** 移除這次沒有選到的 ID，用於讀回草稿或改選球員之後。 */
export function keepKnownPlayers(roster: RosterDraft, known: Set<string>): RosterDraft {
  const keep = (label: TeamLabel) => roster[label].filter((id) => known.has(id));
  return { A: keep('A'), B: keep('B'), C: keep('C') };
}

export function toSlots(roster: RosterDraft): SlotInput[] {
  return LABELS.flatMap((label, team) =>
    Array.from({ length: TEAM_SIZE }, (_, index) => ({
      slotNo: team * TEAM_SIZE + index + 1,
      draftTeam: team + 1,
      playerId: roster[label][index] ?? null,
      bindGroup: null,
    })),
  );
}

/** 讀回存在手機裡的草稿；格式不對時從空白開始。 */
export function parseRoster(text: string | null): RosterDraft {
  try {
    const value: unknown = JSON.parse(text ?? 'null');
    if (typeof value !== 'object' || value === null) return EMPTY_ROSTER;
    const seen = new Set<string>();
    const read = (label: TeamLabel) => {
      const ids = (value as Partial<Record<TeamLabel, unknown>>)[label];
      if (!Array.isArray(ids)) return [];
      return ids
        .filter((id): id is string => {
          if (typeof id !== 'string' || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .slice(0, TEAM_SIZE);
    };
    return { A: read('A'), B: read('B'), C: read('C') };
  } catch {
    return EMPTY_ROSTER;
  }
}
