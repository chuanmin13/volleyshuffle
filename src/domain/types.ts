export type TeamLabel = 'A' | 'B' | 'C';
export type Gender = 'M' | 'F';
export type SetNo = 1 | 2 | 3;

/** 一局的比分。命名為 GameSet 系列，避免和內建的 Set 撞名。 */
export interface GameSetScore {
  home: number;
  away: number;
}

/** 第 1、2、3 局的比分，未填為 null。 */
export type RoundScores = [
  GameSetScore | null,
  GameSetScore | null,
  GameSetScore | null,
];

export interface Matchup {
  home: TeamLabel;
  away: TeamLabel;
}
