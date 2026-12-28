import { describe, expect, it } from 'vitest';
import {
  addBinding,
  createBalanceInput,
  createDraft,
  DEFAULT_SETTINGS,
  dropPlayer,
  getUnevenFemales,
  includePlayer,
  parseDraft,
  removeBinding,
  teamsToSlots,
  type NextRoundDraft,
} from './nextRound';
import { balanceTeams } from './balance/balance';
import type { PlayedRound } from './points';
import {
  clearBindings,
  getBrokenBindings,
  getLoneBindings,
  replaceSlot,
  swapSlots,
} from './swap';

const ids = Array.from({ length: 18 }, (_, i) => `p${i}`);
const draft: NextRoundDraft = { playerIds: ids.slice(0, 17), bindings: [['p0', 'p1', 'p2']] };

describe('下一輪名單與綁定', () => {
  it('沿用上一輪，略過補位', () => {
    expect(
      createDraft([
        { playerId: 'a', bindGroup: 3 },
        { playerId: null, bindGroup: null },
        { playerId: 'b', bindGroup: 3 },
        { playerId: 'c', bindGroup: null },
      ]),
    ).toEqual({ playerIds: ['a', 'b', 'c'], bindings: [['a', 'b']] });
  });

  it('離場的人移出綁定，剩 1 人時解除', () => {
    const two = dropPlayer(draft, 'p0');
    expect(two.bindings).toEqual([['p1', 'p2']]);
    expect(dropPlayer(two, 'p1').bindings).toEqual([]);
  });

  it('讀回草稿時檢查內容', () => {
    expect(parseDraft(JSON.stringify(draft))).toEqual(draft);
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft('{bad')).toBeNull();
    expect(parseDraft('{"playerIds":["a","a","b"],"bindings":[["a","b"],["a","x"],3]}')).toEqual({
      playerIds: ['a', 'b'],
      bindings: [['a', 'b']],
    });
  });

  it('最多 18 人，不能重複', () => {
    const full = includePlayer(draft, 'new');
    expect(full.playerIds).toHaveLength(18);
    expect(includePlayer(full, 'extra')).toBe(full);
    expect(includePlayer(draft, 'p3')).toBe(draft);
  });

  it('綁定需 2 到 6 人，一人只能在一組', () => {
    expect(addBinding(draft, ['p3', 'p4']).bindings).toHaveLength(2);
    for (const invalid of [['p3'], ids.slice(3, 10), ['p0', 'p3'], ['p3', 'nobody']]) {
      expect(addBinding(draft, invalid)).toBe(draft);
    }
    expect(removeBinding(draft, 0).bindings).toEqual([]);
  });
});

describe('分隊輸入', () => {
  const round: PlayedRound = {
    teams: { A: ids.slice(0, 6), B: ids.slice(6, 12), C: ids.slice(12, 17) },
    scores: [
      { home: 25, away: 20 },
      { home: 22, away: 25 },
      { home: 25, away: 23 },
    ],
  };

  it('帶入積分、性別、綁定和同隊紀錄，並能直接分隊', () => {
    const genders = new Map(ids.map((id, i) => [id, i % 6 === 0 ? ('F' as const) : ('M' as const)]));
    const input = createBalanceInput(draft, genders, [round], DEFAULT_SETTINGS);
    expect(input.slots[0]).toEqual({
      playerId: 'p0', gender: 'F', points: 50, setsPlayed: 2, bindGroup: 1,
    });
    expect(input.slots[17]).toMatchObject({ playerId: null, gender: null, bindGroup: null });
    expect(input).toMatchObject({ completedSets: 2, history: [[round.teams.A, round.teams.B, round.teams.C]] });

    const result = balanceTeams(input);
    if (!result.ok) throw new Error(result.reason);
    const slots = teamsToSlots(result.teams);
    expect(slots.map((slot) => slot.slotNo)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
    expect(getBrokenBindings(slots)).toEqual([]);
    expect(getUnevenFemales(result.teams)).toBeNull();
  });

  it('女生沒有平均時回傳各隊人數', () => {
    const team = (females: number) =>
      Array.from({ length: 6 }, (_, i) => ({ gender: i < females ? ('F' as const) : null }));
    expect(getUnevenFemales([team(2), team(1), team(0)])).toEqual([2, 1, 0]);
    expect(getUnevenFemales([team(2), team(1), team(1)])).toBeNull();
  });
});

describe('手動換人', () => {
  const slots = teamsToSlots([
    ids.slice(0, 6).map((playerId, i) => ({ playerId, bindGroup: i < 2 ? 1 : null })),
    ids.slice(6, 12).map((playerId) => ({ playerId, bindGroup: null })),
    [...ids.slice(12, 17), null].map((playerId) => ({ playerId, bindGroup: null })),
  ]);

  it('交換後位置不變，也能和補位交換', () => {
    const next = swapSlots(slots, 3, 18);
    expect(next.map((slot) => slot.slotNo)).toEqual(slots.map((slot) => slot.slotNo));
    expect(next[2]).toMatchObject({ playerId: null, draftTeam: 1 });
    expect(next[17]).toMatchObject({ playerId: 'p2', draftTeam: 3 });
  });

  it('換成補位或別人時移出綁定，剩 1 人的組能被找出', () => {
    const left = replaceSlot(slots, 1, { playerId: null });
    expect(left[0]).toEqual({ slotNo: 1, draftTeam: 1, playerId: null, bindGroup: null });
    expect(getLoneBindings(left)).toEqual([1]);
    expect(getLoneBindings(slots)).toEqual([]);
    expect(replaceSlot(slots, 18, { playerId: 'new' })[17].playerId).toBe('new');
  });

  it('拆散綁定時能找出並解除該組', () => {
    const next = swapSlots(slots, 1, 7);
    expect(getBrokenBindings(slots)).toEqual([]);
    expect(getBrokenBindings(next)).toEqual([1]);
    expect(clearBindings(next, [1]).every((slot) => slot.bindGroup === null)).toBe(true);
  });
});
