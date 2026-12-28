import { getMatchup } from './matchups';
import type { RoundScores, SetNo, TeamLabel } from './types';

export interface PlayedRound {
  /** 各隊的球員 ID，不含補位。 */
  teams: Record<TeamLabel, string[]>;
  scores: RoundScores;
}

export interface PlayerPoints {
  playerId: string;
  points: number;
  setsPlayed: number;
  /** 每輪得分；該輪沒有出賽為 null。 */
  byRound: (number | null)[];
}

export interface RankedPlayer extends PlayerPoints {
  rank: number;
}

const LABELS: TeamLabel[] = ['A', 'B', 'C'];
const SET_NOS: SetNo[] = [1, 2, 3];

export function calculatePoints(rounds: PlayedRound[]): PlayerPoints[] {
  const players = new Map<string, PlayerPoints>();

  rounds.forEach((round, roundIndex) => {
    const teamPoints = { A: 0, B: 0, C: 0 };
    const teamSets = { A: 0, B: 0, C: 0 };
    for (const setNo of SET_NOS) {
      const score = round.scores[setNo - 1];
      const matchup = getMatchup(setNo, round.scores);
      if (!score || !matchup) continue;
      teamPoints[matchup.home] += score.home;
      teamPoints[matchup.away] += score.away;
      teamSets[matchup.home] += 1;
      teamSets[matchup.away] += 1;
    }

    for (const label of LABELS) {
      for (const playerId of round.teams[label]) {
        const player = players.get(playerId) ?? {
          playerId,
          points: 0,
          setsPlayed: 0,
          byRound: rounds.map(() => null),
        };
        player.points += teamPoints[label];
        player.setsPlayed += teamSets[label];
        player.byRound[roundIndex] = teamPoints[label];
        players.set(playerId, player);
      }
    }
  });

  return [...players.values()];
}

/** 由高到低排序，同分並列名次（1、1、3）。 */
export function rankPlayers(players: PlayerPoints[]): RankedPlayer[] {
  return players
    .map((player) => ({
      ...player,
      rank: 1 + players.filter((other) => other.points > player.points).length,
    }))
    .sort((a, b) => a.rank - b.rank);
}
