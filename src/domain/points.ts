import { getMatchup } from './matchups';
import type { RoundScores, SetNo, TeamLabel } from './types';

export type TeamPlayerIds = Record<TeamLabel, string[]>;

export interface PlayedRound {
  /** 各隊目前的球員 ID，不含補位。 */
  teams: TeamPlayerIds;
  scores: RoundScores;
  /** 第 1、2、3 局當時的名單；沒有中途換人的局為 null，使用 teams。 */
  setTeams?: (TeamPlayerIds | null)[];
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
    const getPlayer = (playerId: string) => {
      const player = players.get(playerId) ?? {
        playerId,
        points: 0,
        setsPlayed: 0,
        byRound: rounds.map(() => null),
      };
      player.byRound[roundIndex] ??= 0;
      players.set(playerId, player);
      return player;
    };

    // 在名單上但還沒得分的人也要列出。
    for (const label of LABELS) round.teams[label].forEach(getPlayer);

    for (const setNo of SET_NOS) {
      const score = round.scores[setNo - 1];
      const matchup = getMatchup(setNo, round.scores);
      if (!score || !matchup) continue;
      const teams = round.setTeams?.[setNo - 1] ?? round.teams;
      for (const side of ['home', 'away'] as const) {
        for (const playerId of teams[matchup[side]]) {
          const player = getPlayer(playerId);
          player.points += score[side];
          player.setsPlayed += 1;
          player.byRound[roundIndex] = (player.byRound[roundIndex] ?? 0) + score[side];
        }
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
