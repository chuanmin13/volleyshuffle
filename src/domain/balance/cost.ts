import type { BalanceInput, Slot } from './types';

/** 計算用積分。補位和尚未出賽的人採平均值，避免被當成最弱的球員。 */
export function getStrengths(slots: Slot[], completedSets: number): number[] {
  const played = slots.map((slot) =>
    slot.playerId !== null && slot.setsPlayed > 0
      ? (slot.points / slot.setsPlayed) * completedSets
      : null,
  );
  const known = played.filter((value) => value !== null);
  const average = known.length
    ? known.reduce((sum, value) => sum + value, 0) / known.length
    : 0;
  return played.map((value) => value ?? average);
}

/** 每兩個位置同隊的懲罰分數，以及是否曾經同隊。 */
export function getPairPenalties({
  slots,
  history,
  weights,
}: Pick<BalanceInput, 'slots' | 'history' | 'weights'>) {
  const size = slots.length;
  const penalty = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const repeated = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const indexById = new Map<string, number>();
  slots.forEach((slot, index) => {
    if (slot.playerId !== null) indexById.set(slot.playerId, index);
  });

  history.forEach((teams, roundIndex) => {
    const weight =
      roundIndex === history.length - 1 ? weights.lastRound : weights.olderRound;
    for (const team of teams) {
      const members = team
        .map((id) => indexById.get(id))
        .filter((index) => index !== undefined);
      for (const a of members) {
        for (const b of members) {
          const bound =
            slots[a].bindGroup !== null && slots[a].bindGroup === slots[b].bindGroup;
          if (a === b || bound) continue;
          penalty[a][b] += weight;
          repeated[a][b] = true;
        }
      }
    }
  });
  return { penalty, repeated };
}
