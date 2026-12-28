import { getPairPenalties, getStrengths } from './cost';
import { shuffle, type Random } from './random';
import type { BalanceInput, BalanceResult, Slot } from './types';

const TEAM_COUNT = 3;
const TEAM_SIZE = 6;
const SLOT_COUNT = TEAM_COUNT * TEAM_SIZE;
const EPSILON = 1e-9;

export interface BalanceOptions {
  random?: Random;
  /** 重新分隊時傳入目前的隊伍；有其他組合可選時會避開它。 */
  exclude?: Slot[][];
}

interface Leaf {
  femaleSpread: number;
  vacancySpread: number;
  cost: number;
}

export function balanceTeams(
  input: BalanceInput,
  { random = Math.random, exclude }: BalanceOptions = {},
): BalanceResult {
  const { slots } = input;
  assertValidSlots(slots);

  const units = toUnits(slots);
  const strengths = getStrengths(slots, input.completedSets);
  const { penalty, repeated } = getPairPenalties(input);

  const unitStrength = units.map((u) => u.reduce((sum, i) => sum + strengths[i], 0));
  const unitFemales = units.map((u) => count(u, (i) => slots[i].gender === 'F'));
  const unitVacancies = units.map((u) => count(u, (i) => slots[i].playerId === null));
  // 單位之間的懲罰；同一綁定組內不計。
  const unitPenalty = units.map((a) =>
    units.map((b) => {
      let sum = 0;
      for (const i of a) for (const j of b) sum += penalty[i][j];
      return sum;
    }),
  );

  const size = [0, 0, 0];
  const strength = [0, 0, 0];
  const females = [0, 0, 0];
  const vacancies = [0, 0, 0];
  const teams: number[][] = [[], [], []];
  const leaf: Leaf = { femaleSpread: 0, vacancySpread: 0, cost: 0 };

  function search(onLeaf: () => void, costLimit: () => number) {
    const place = (unitIndex: number, repeatCost: number) => {
      if (repeatCost > costLimit()) return;
      if (unitIndex === units.length) {
        leaf.femaleSpread = spread(females);
        leaf.vacancySpread = spread(vacancies);
        leaf.cost = spread(strength) + repeatCost;
        onLeaf();
        return;
      }
      const unitSize = units[unitIndex].length;
      for (let t = 0; t < TEAM_COUNT; t++) {
        const wasEmpty = size[t] === 0;
        if (size[t] + unitSize <= TEAM_SIZE) {
          const team = teams[t];
          let added = 0;
          for (let m = 0; m < team.length; m++) added += unitPenalty[unitIndex][team[m]];
          const previousStrength = strength[t];
          size[t] += unitSize;
          strength[t] += unitStrength[unitIndex];
          females[t] += unitFemales[unitIndex];
          vacancies[t] += unitVacancies[unitIndex];
          team.push(unitIndex);

          place(unitIndex + 1, repeatCost + added);

          team.pop();
          size[t] -= unitSize;
          strength[t] = previousStrength;
          females[t] -= unitFemales[unitIndex];
          vacancies[t] -= unitVacancies[unitIndex];
        }
        // 空的隊伍彼此等價，只試第一個。
        if (wasEmpty) break;
      }
    };
    place(0, 0);
  }

  // 性別和補位都已達理論最佳時，才能只靠懲罰分數提早放棄。
  const minFemaleSpread = minimumSpread(slots, (s) => s.gender === 'F');
  const minVacancySpread = minimumSpread(slots, (s) => s.playerId === null);
  const best: Leaf = { femaleSpread: Infinity, vacancySpread: Infinity, cost: Infinity };
  const limit = (extra: number) =>
    best.femaleSpread === minFemaleSpread && best.vacancySpread === minVacancySpread
      ? best.cost + extra + EPSILON
      : Infinity;

  // 第一次走訪：找最佳值。
  let evaluated = 0;
  search(
    () => {
      evaluated++;
      if (isBetter(leaf, best)) Object.assign(best, leaf);
    },
    () => limit(0),
  );
  if (evaluated === 0) return { ok: false, reason: 'BINDINGS_DO_NOT_FIT' };

  // 第二次走訪：從夠好的組合中等機率抽一組。
  const excluded = exclude && teamKey(exclude);
  let candidates = 0;
  let seen = 0;
  let chosen: number[][] = [];
  let fallback: number[][] = [];
  const poolLimit = limit(input.tolerance);
  const toSlots = (team: number[]) => team.flatMap((u) => units[u].map((i) => slots[i]));
  search(
    () => {
      if (
        leaf.femaleSpread !== best.femaleSpread ||
        leaf.vacancySpread !== best.vacancySpread ||
        leaf.cost > best.cost + input.tolerance + EPSILON
      ) {
        return;
      }
      candidates++;
      if (candidates === 1) fallback = teams.map((team) => [...team]);
      if (excluded && teamKey(teams.map(toSlots)) === excluded) return;
      seen++;
      if (random() * seen >= 1) return;
      chosen = teams.map((team) => [...team]);
    },
    () => poolLimit,
  );

  const picked = shuffle(seen > 0 ? chosen : fallback, random).map((team) =>
    team.flatMap((u) => units[u]),
  );
  const totals = picked.map((team) => team.reduce((sum, i) => sum + strengths[i], 0));

  return {
    ok: true,
    teams: picked.map((team) => team.map((i) => slots[i])),
    femaleSpread: best.femaleSpread,
    vacancySpread: best.vacancySpread,
    pointSpread: spread(totals),
    repeatedPairs: picked.reduce((sum, team) => sum + countPairs(team, repeated), 0),
    genderLimitedByBinding: best.femaleSpread > minFemaleSpread,
    candidates,
    evaluated,
  };
}

/** 綁定組合併為一個單位，由大到小排序。 */
function toUnits(slots: Slot[]): number[][] {
  const groups = new Map<number, number[]>();
  const units: number[][] = [];
  slots.forEach((slot, index) => {
    const group = slot.bindGroup === null ? undefined : groups.get(slot.bindGroup);
    if (group) {
      group.push(index);
      return;
    }
    const unit = [index];
    units.push(unit);
    if (slot.bindGroup !== null) groups.set(slot.bindGroup, unit);
  });
  return units.sort((a, b) => b.length - a.length);
}

function assertValidSlots(slots: Slot[]) {
  if (slots.length !== SLOT_COUNT) throw new RangeError('必須剛好有 18 個位置');
  const ids = slots.flatMap((slot) => slot.playerId ?? []);
  if (new Set(ids).size !== ids.length) throw new RangeError('球員重複');
  if (slots.some((slot) => slot.playerId === null && slot.bindGroup !== null)) {
    throw new RangeError('補位不能綁定');
  }
}

/** 與隊伍和成員順序無關的識別字串。 */
export function teamKey(teams: Slot[][]): string {
  return teams
    .map((team) => JSON.stringify(team.flatMap((slot) => slot.playerId ?? []).sort()))
    .sort()
    .join('|');
}

function isBetter(a: Leaf, b: Leaf): boolean {
  if (a.femaleSpread !== b.femaleSpread) return a.femaleSpread < b.femaleSpread;
  if (a.vacancySpread !== b.vacancySpread) return a.vacancySpread < b.vacancySpread;
  return a.cost < b.cost - EPSILON;
}

function minimumSpread(slots: Slot[], predicate: (slot: Slot) => boolean): number {
  return count(slots, predicate) % TEAM_COUNT === 0 ? 0 : 1;
}

function countPairs(team: number[], pairs: boolean[][]): number {
  let total = 0;
  for (let a = 0; a < team.length; a++) {
    for (let b = a + 1; b < team.length; b++) if (pairs[team[a]][team[b]]) total++;
  }
  return total;
}

function spread(v: number[]): number {
  return Math.max(v[0], v[1], v[2]) - Math.min(v[0], v[1], v[2]);
}

function count<T>(items: T[], predicate: (item: T) => boolean): number {
  return items.reduce((total, item) => total + (predicate(item) ? 1 : 0), 0);
}
