import { describe, expect, it } from 'vitest';
import { balanceTeams, teamKey } from './balance';
import { getPairPenalties, getStrengths } from './cost';
import { createRandom } from './random';
import type { BalanceInput, BalanceSuccess, Slot } from './types';

const ids = Array.from({ length: 18 }, (_, i) => `p${i}`);
const roundOne = [ids.slice(0, 6), ids.slice(6, 12), ids.slice(12)];

function makeInput(
  edit: (slot: Slot, index: number) => Partial<Slot> = () => ({}),
  overrides: Partial<BalanceInput> = {},
): BalanceInput {
  return {
    slots: ids.map((playerId, index) => {
      const slot: Slot = {
        playerId,
        gender: 'M',
        points: [50, 43, 47][Math.floor(index / 6)],
        setsPlayed: 2,
        bindGroup: null,
      };
      return { ...slot, ...edit(slot, index) };
    }),
    history: [roundOne],
    completedSets: 2,
    weights: { lastRound: 5, olderRound: 2 },
    tolerance: 0,
    ...overrides,
  };
}

function solve(input: BalanceInput, seed = 1): BalanceSuccess {
  const result = balanceTeams(input, { random: createRandom(seed) });
  if (!result.ok) throw new Error(result.reason);
  expect(result.teams.map((team) => team.length)).toEqual([6, 6, 6]);
  expect(new Set(result.teams.flat()).size).toBe(18);
  return result;
}

const bind = (...sizes: number[]) => {
  const groups = sizes.flatMap((size, group) => new Array<number>(size).fill(group));
  return (_: Slot, index: number) => ({ bindGroup: groups[index] ?? null });
};
const females = (teams: Slot[][]) =>
  teams.map((team) => team.filter((slot) => slot.gender === 'F').length).sort();
const vacancy = { playerId: null, gender: null, points: 0, setsPlayed: 0 };

describe('分隊', () => {
  it('無綁定時走訪全部 2,858,856 種組合', () => {
    const input = makeInput(() => ({ points: 0 }), { history: [] });
    expect(solve(input).evaluated).toBe(2_858_856);
  });

  it('第一輪後：三隊各 280 分，重複同隊 9 對', () => {
    const result = solve(makeInput());
    expect(
      result.teams.map((team) => team.reduce((sum, slot) => sum + slot.points, 0)),
    ).toEqual([280, 280, 280]);
    expect(result).toMatchObject({ pointSpread: 0, repeatedPairs: 9, candidates: 121_500 });
  });

  it('3 位女生平均分到三隊', () => {
    const result = solve(makeInput((_, i) => (i < 3 ? { gender: 'F' } : {})));
    expect(females(result.teams)).toEqual([1, 1, 1]);
    expect(result.genderLimitedByBinding).toBe(false);
  });

  it('2 位女生綁定時分成 2、1、0，並標示原因', () => {
    const result = solve(
      makeInput((_, i) => ({
        gender: i < 3 ? 'F' : 'M',
        bindGroup: i < 2 ? 1 : null,
      })),
    );
    expect(females(result.teams)).toEqual([0, 1, 2]);
    expect(result.genderLimitedByBinding).toBe(true);
  });

  it.each([[[2]], [[6]], [[2, 3, 4]], [[5, 5, 5]], [[6, 6, 6]]])(
    '綁定 %j 人都不拆散',
    (sizes) => {
      const result = solve(makeInput(bind(...sizes)));
      sizes.forEach((_, group) => {
        const teams = result.teams.filter((t) => t.some((s) => s.bindGroup === group));
        expect(teams).toHaveLength(1);
      });
    },
  );

  it('綁定 4、4、4、3 人排不進三隊', () => {
    expect(balanceTeams(makeInput(bind(4, 4, 4, 3)))).toEqual({
      ok: false,
      reason: 'BINDINGS_DO_NOT_FIT',
    });
  });

  it('2 個補位分在不同隊', () => {
    const result = solve(makeInput((_, i) => (i < 2 ? vacancy : {})));
    expect(result.vacancySpread).toBe(1);
  });

  it('補位和晚到的人採平均分', () => {
    const { slots } = makeInput((_, i) => {
      if (i === 0) return vacancy;
      return i === 1 ? { points: 0, setsPlayed: 0 } : { points: i % 2 ? 40 : 60 };
    });
    expect(getStrengths(slots, 2).slice(0, 4)).toEqual([50, 50, 60, 40]);
  });

  it('缺席一輪的人，依每局平均換算', () => {
    const { slots } = makeInput((_, i) => (i === 0 ? { points: 45, setsPlayed: 2 } : {}));
    expect(getStrengths(slots, 4)[0]).toBe(90);
  });

  it('本輪綁定的人不計入重複同隊', () => {
    const { penalty } = getPairPenalties(makeInput(bind(2)));
    expect(penalty[0][1]).toBe(0);
    expect(penalty[0][2]).toBe(5);
  });

  it('相同種子得到相同結果', () => {
    expect(solve(makeInput(), 7).teams).toEqual(solve(makeInput(), 7).teams);
  });

  it('重新分隊會避開目前的組合', () => {
    const input = makeInput(bind(5, 5, 5), { history: [], tolerance: 100 });
    const first = solve(input);
    for (let seed = 1; seed <= 20; seed++) {
      const next = balanceTeams(input, {
        random: createRandom(seed),
        exclude: first.teams,
      });
      if (!next.ok) throw new Error(next.reason);
      expect(teamKey(next.teams)).not.toBe(teamKey(first.teams));
    }
  });

  it('只有一種組合時，重新分隊仍回傳該組合', () => {
    const input = makeInput(bind(6, 6, 6));
    const first = solve(input);
    const next = balanceTeams(input, { exclude: first.teams });
    expect(next).toMatchObject({ ok: true, candidates: 1 });
  });

  it('拒絕不合法的名單', () => {
    const input = makeInput();
    expect(() => balanceTeams({ ...input, slots: input.slots.slice(1) })).toThrow('18');
    expect(() => balanceTeams(makeInput(() => ({ playerId: 'same' })))).toThrow('重複');
    expect(() =>
      balanceTeams(makeInput((_, i) => (i === 0 ? { ...vacancy, bindGroup: 1 } : {}))),
    ).toThrow('補位');
  });
});

describe('與獨立的暴力解比對', () => {
  it.each([1, 2, 3, 4])('隨機名單 %i', (seed) => {
    const random = createRandom(seed);
    const pick = () => Math.floor(random() * 3);
    const older = [0, 1, 2].map((t) => ids.filter((_, i) => i % 3 === t));
    const input = makeInput(
      (_, i) => {
        if (i >= 18 - seed) return vacancy;
        return {
          gender: random() < 0.35 ? 'F' : 'M',
          points: 60 + Math.floor(random() * 41),
          setsPlayed: 4,
          bindGroup: i < 3 ? 1 : i > 6 && i < 7 + pick() ? 2 : null,
        };
      },
      { history: [older, roundOne], completedSets: 4 },
    );
    const result = solve(input, seed);
    expect(score(input, result.teams)).toEqual(bruteForce(input));
  }, 120_000);
});

/** 直接依規則計分，不使用正式程式的搜尋過程。 */
function score(input: BalanceInput, teams: Slot[][]): number[] {
  const strengths = getStrengths(input.slots, input.completedSets);
  const { penalty } = getPairPenalties(input);
  const indexes = teams.map((team) => team.map((slot) => input.slots.indexOf(slot)));
  return scoreIndexes(input, indexes, strengths, penalty);
}

function scoreIndexes(
  input: BalanceInput,
  teams: number[][],
  strengths: number[],
  penalty: number[][],
): number[] {
  const f = [0, 0, 0];
  const v = [0, 0, 0];
  const s = [0, 0, 0];
  let repeat = 0;
  teams.forEach((team, t) => {
    team.forEach((i, position) => {
      if (input.slots[i].gender === 'F') f[t]++;
      if (input.slots[i].playerId === null) v[t]++;
      s[t] += strengths[i];
      for (let j = position + 1; j < 6; j++) repeat += penalty[i][team[j]];
    });
  });
  const range = (x: number[]) => Math.max(...x) - Math.min(...x);
  return [range(f), range(v), Math.round((range(s) + repeat) * 1e6) / 1e6];
}

function bruteForce(input: BalanceInput): number[] {
  const strengths = getStrengths(input.slots, input.completedSets);
  const { penalty } = getPairPenalties(input);
  let best = [Infinity, Infinity, Infinity];
  const bindings = input.slots.map((slot) => slot.bindGroup);
  const intact = (team: number[]) =>
    team.every(
      (i) =>
        bindings[i] === null ||
        bindings.every((b, j) => b !== bindings[i] || team.includes(j)),
    );
  for (const first of combinations(range(1, 18), 5)) {
    const a = [0, ...first];
    if (!intact(a)) continue;
    const rest = range(1, 18).filter((i) => !a.includes(i));
    for (const second of combinations(rest.slice(1), 5)) {
      const b = [rest[0], ...second];
      if (!intact(b)) continue;
      const c = rest.filter((i) => !b.includes(i));
      const current = scoreIndexes(input, [a, b, c], strengths, penalty);
      const difference = current.findIndex((value, i) => value !== best[i]);
      if (difference >= 0 && current[difference] < best[difference]) best = current;
    }
  }
  return best;
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from }, (_, i) => from + i);
}

function* combinations(items: number[], size: number): Generator<number[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let i = 0; i <= items.length - size; i++) {
    for (const rest of combinations(items.slice(i + 1), size - 1)) yield [items[i], ...rest];
  }
}
