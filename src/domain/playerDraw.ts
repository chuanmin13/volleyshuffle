import type { Random } from './balance/random';
import { shuffle } from './balance/random';
import type { Gender } from './types';

/** 個人抽的一個位置，可能是球員或補位。 */
export interface DrawPerson {
  slotNo: number;
  playerId: string | null;
  gender: Gender | null;
  bindGroup: number | null;
  /** 目前安排的隊伍（1 到 3）。抽到之前還會變。 */
  draftTeam: number;
  /** 抽到的卡片位置，還沒抽為 null。 */
  cardNo: number | null;
  /** 分隊用的積分，補位和剛加入的人採平均分。 */
  strength: number;
}

export interface DrawPools<T> {
  /** 綁定組，先抽，每組一張。 */
  bound: T[][];
  /** 積分相同或相近的人一起抽，男女分開。 */
  pools: T[][];
}

/** 一列最多幾張卡。 */
export const ROW_SIZE = 6;
/** 一池至少幾個人，太少就沒有抽卡的感覺。 */
const MIN_POOL_SIZE = 4;
/** 重新安排時，三隊總分差距至少容許這麼多。 */
const SPREAD_TOLERANCE = 3;
const MAX_ATTEMPTS = 3000;

/** 排序只看積分和球員，不能透露目前安排的隊伍。 */
export function createDrawPools<T extends DrawPerson>(people: T[]): DrawPools<T> {
  const groups = new Map<number, T[]>();
  for (const person of people) {
    if (person.bindGroup === null) continue;
    groups.set(person.bindGroup, [...(groups.get(person.bindGroup) ?? []), person]);
  }
  const free = people.filter((person) => person.bindGroup === null);
  return {
    bound: [...groups].toSorted(([a], [b]) => a - b).map(([, members]) => members),
    pools: [
      ...splitByStrength(free.filter((person) => person.gender !== 'F')),
      ...splitByStrength(free.filter((person) => person.gender === 'F')),
    ],
  };
}

function splitByStrength<T extends DrawPerson>(people: T[]): T[][] {
  const sorted = people.toSorted(
    (a, b) =>
      Math.round(b.strength) - Math.round(a.strength) ||
      (a.playerId ?? '~').localeCompare(b.playerId ?? '~') ||
      a.slotNo - b.slotNo,
  );
  const pools: T[][] = [];
  for (const person of sorted) {
    const last = pools.at(-1);
    if (last && Math.round(last[0].strength) === Math.round(person.strength)) {
      last.push(person);
    } else {
      pools.push([person]);
    }
  }
  // 從最小的一池開始，併入分數最接近的一池，直到每池人數足夠。
  for (;;) {
    const smallest = Math.min(...pools.map((pool) => pool.length));
    if (smallest >= MIN_POOL_SIZE || pools.length <= 1) return pools;
    const index = pools.findIndex((pool) => pool.length === smallest);
    const gap = (upper: number) =>
      upper < 0 || upper >= pools.length - 1
        ? Infinity
        : pools[upper][pools[upper].length - 1].strength - pools[upper + 1][0].strength;
    const upper = gap(index - 1) <= gap(index) ? index - 1 : index;
    pools.splice(upper, 2, [...pools[upper], ...pools[upper + 1]]);
  }
}

/**
 * 隨機重新安排還沒抽的人，回傳 18 個位置的隊伍（依 slotNo 排列）。
 * 只在同一池裡交換，並排除讓三隊總分差太多的結果；已抽的人和綁定組不變。
 */
export function arrangeUndrawn(
  people: DrawPerson[],
  random: Random = Math.random,
): number[] {
  const current = people.toSorted((a, b) => a.slotNo - b.slotNo);
  const teams = current.map((person) => person.draftTeam);
  const maxPoints = Math.max(SPREAD_TOLERANCE, getSpread(current, teams, getStrength));
  const maxVacancies = getSpread(current, teams, isVacant);
  const pools = createDrawPools(current)
    .pools.map((pool) => pool.filter((person) => person.cardNo === null))
    .filter((pool) => pool.length > 1);

  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const next = [...teams];
    for (const pool of pools) {
      const options = shuffle(
        pool.map((person) => person.draftTeam),
        random,
      );
      pool.forEach((person, index) => {
        next[current.indexOf(person)] = options[index];
      });
    }
    if (
      getSpread(current, next, getStrength) <= maxPoints + 1e-9 &&
      getSpread(current, next, isVacant) <= maxVacancies
    ) {
      return next;
    }
  }
  return teams;
}

const getStrength = (person: DrawPerson) => person.strength;
const isVacant = (person: DrawPerson) => (person.playerId === null ? 1 : 0);

function getSpread(
  people: DrawPerson[],
  teams: number[],
  valueOf: (person: DrawPerson) => number,
): number {
  const totals = [0, 0, 0];
  people.forEach((person, index) => {
    totals[teams[index] - 1] += valueOf(person);
  });
  return Math.max(...totals) - Math.min(...totals);
}

/** 把小池併排在同一列，讓所有卡片盡量放進一個畫面。 */
export function packPools<T>(pools: T[][]): T[][][] {
  const rows: T[][][] = [];
  for (const pool of pools) {
    const row = rows.find(
      (items) =>
        items.reduce((sum, item) => sum + item.length, 0) + pool.length <= ROW_SIZE,
    );
    if (row) row.push(pool);
    else rows.push([pool]);
  }
  return rows;
}
