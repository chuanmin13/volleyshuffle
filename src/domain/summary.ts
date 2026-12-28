import type { RankedPlayer } from './points';

/** 可以貼到 LINE 的名次表。 */
export function toSummaryText(
  title: string,
  players: Pick<RankedPlayer, 'playerId' | 'rank' | 'points'>[],
  names: Map<string, { name: string }>,
): string {
  const lines = players.map(
    ({ playerId, rank, points }) => `${rank}. ${names.get(playerId)?.name ?? ''} ${points}`,
  );
  return [title, ...lines].join('\n');
}
