import { describe, expect, it } from 'vitest';
import { createRandom } from './balance/random';
import {
  arrangeUndrawn,
  createDrawPools,
  packPools,
  type DrawPerson,
} from './playerDraw';

/** 三隊總分相同：每隊 2 個 50、2 個 47、1 個 43，加上 1 位女生。 */
function createPeople(overrides: Record<number, Partial<DrawPerson>> = {}): DrawPerson[] {
  return Array.from({ length: 18 }, (_, i) => ({
    slotNo: i + 1,
    playerId: `p${String(i).padStart(2, '0')}`,
    gender: i % 6 === 5 ? ('F' as const) : ('M' as const),
    bindGroup: null,
    draftTeam: Math.floor(i / 6) + 1,
    cardNo: null,
    strength: [50, 50, 47, 47, 43, 47][i % 6],
    ...overrides[i + 1],
  }));
}

const slotNos = (pools: DrawPerson[][]) => pools.map((pool) => pool.map((p) => p.slotNo));

describe('createDrawPools', () => {
  it('積分相同的人同一池，男女分開，綁定的人獨立一組', () => {
    const { bound, pools } = createDrawPools(
      createPeople({ 1: { bindGroup: 1 }, 6: { bindGroup: 1 } }),
    );
    expect(slotNos(bound)).toEqual([[1, 6]]);
    expect(slotNos(pools)).toEqual([
      [2, 7, 8, 13, 14],
      [3, 4, 9, 10, 15, 16, 5, 11, 17],
      [12, 18],
    ]);
  });

  it('不到 4 人的池併入分數最接近的池', () => {
    const strengths = [101, 101, 99, 99, 95, 95, 95, 95, 93, 93, 93, 93, 92, 92, 86, 86];
    const people = createPeople().map((person, i) => ({
      ...person,
      gender: i < 16 ? ('M' as const) : ('F' as const),
      strength: strengths[i] ?? 86,
    }));
    const { pools } = createDrawPools(people);
    expect(pools.map((pool) => pool.map((p) => p.strength))).toEqual([
      [101, 101, 99, 99],
      [95, 95, 95, 95],
      [93, 93, 93, 93, 92, 92, 86, 86],
      [86, 86],
    ]);
  });

  it('池的順序不受目前安排的隊伍影響', () => {
    const people = createPeople();
    const moved = people.map((p) => ({ ...p, draftTeam: 4 - p.draftTeam }));
    expect(slotNos(createDrawPools(moved).pools)).toEqual(
      slotNos(createDrawPools(people).pools),
    );
  });
});

describe('arrangeUndrawn', () => {
  it('每次抽都隨機，抽完後三隊人數、女生、綁定和總分仍然平均', () => {
    const results = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const random = createRandom(seed);
      let people = createPeople({
        2: { bindGroup: 1 },
        3: { bindGroup: 1 },
        17: { playerId: null, gender: null },
        5: { playerId: null, gender: null },
      });
      for (const { slotNo } of people) {
        const before = people;
        const teams = arrangeUndrawn(people, random);
        people = people.map((p) => ({
          ...p,
          draftTeam: teams[p.slotNo - 1],
          cardNo: p.slotNo === slotNo ? slotNo : p.cardNo,
        }));
        before
          .filter((p) => p.cardNo !== null)
          .forEach((p) => expect(teams[p.slotNo - 1]).toBe(p.draftTeam));
      }
      const byTeam = [1, 2, 3].map((team) => people.filter((p) => p.draftTeam === team));
      const totals = byTeam.map((team) => team.reduce((sum, p) => sum + p.strength, 0));
      expect(byTeam.map((team) => team.length)).toEqual([6, 6, 6]);
      expect(byTeam.map((team) => team.filter((p) => p.gender === 'F').length)).toEqual([
        1, 1, 1,
      ]);
      expect(Math.max(...byTeam.map((t) => t.filter((p) => !p.playerId).length))).toBe(1);
      expect(Math.max(...totals) - Math.min(...totals)).toBeLessThanOrEqual(3);
      expect(people[1].draftTeam).toBe(people[2].draftTeam);
      results.add(people.map((p) => p.draftTeam).join(''));
    }
    expect(results.size).toBeGreaterThan(30);
  });
});

it('packPools 把小池併排，一列最多 6 張', () => {
  const pool = (size: number) => new Array<number>(size).fill(0);
  const sizes = (counts: number[]) =>
    packPools(counts.map(pool)).map((row) => row.map((item) => item.length));
  expect(sizes([5, 5, 4, 2])).toEqual([[5], [5], [4, 2]]);
  expect(sizes([2, 3, 2, 10, 1])).toEqual([[2, 3, 1], [2], [10]]);
});
