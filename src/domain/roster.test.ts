import { describe, expect, it } from 'vitest';
import {
  addPlayer,
  countPlayers,
  EMPTY_ROSTER,
  getOpenTeam,
  keepKnownPlayers,
  parseRoster,
  removePlayer,
  toSlots,
  type RosterDraft,
} from './roster';

const six = (prefix: string) => Array.from({ length: 6 }, (_, i) => `${prefix}${i}`);

describe('第一輪名單', () => {
  it('依加入順序排列，換隊時從原本的隊移除', () => {
    let roster = addPlayer(addPlayer(EMPTY_ROSTER, 'A', 'x'), 'A', 'y');
    expect(roster.A).toEqual(['x', 'y']);
    roster = addPlayer(roster, 'B', 'x');
    expect(roster).toEqual({ A: ['y'], B: ['x'], C: [] });
    expect(countPlayers(removePlayer(roster, 'y'))).toBe(1);
  });

  it('隊伍滿 6 人後不能再加，並跳到下一隊', () => {
    const roster: RosterDraft = { A: six('a'), B: [], C: six('c') };
    expect(addPlayer(roster, 'A', 'new')).toBe(roster);
    expect(getOpenTeam(roster, 'A')).toBe('B');
    expect(getOpenTeam(roster, 'C')).toBe('B');
    expect(getOpenTeam({ A: six('a'), B: six('b'), C: six('c') }, 'C')).toBe('C');
  });

  it('17 人時產生 18 個位置，缺的是補位', () => {
    const slots = toSlots({ A: six('a'), B: six('b'), C: six('c').slice(1) });
    expect(slots.map((slot) => slot.slotNo)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect([1, 2, 3].map((t) => slots.filter((s) => s.draftTeam === t).length)).toEqual([6, 6, 6]);
    expect(slots.filter((slot) => slot.playerId === null)).toHaveLength(1);
  });

  it('讀回草稿時略過壞掉、重複或已移出的資料', () => {
    expect(parseRoster(null)).toEqual(EMPTY_ROSTER);
    expect(parseRoster('{oops')).toEqual(EMPTY_ROSTER);
    const roster = parseRoster('{"A":["x","x",3],"B":["x","y"],"C":"bad"}');
    expect(roster).toEqual({ A: ['x'], B: ['y'], C: [] });
    expect(keepKnownPlayers(roster, new Set(['y']))).toEqual({ A: [], B: ['y'], C: [] });
  });
});
