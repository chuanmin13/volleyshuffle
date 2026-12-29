export interface PlayedGame {
  gameNo: number;
  playDate: string;
  title: string;
  isFinished: boolean;
  /** 只含有打到的輪次。 */
  rounds: { roundNo: number; points: number; setsPlayed: number }[];
}

export interface GameRecord {
  gameNo: number;
  playDate: string;
  title: string;
  isFinished: boolean;
  /** 依輪次排列，沒有出賽為 null。 */
  byRound: (number | null)[];
  points: number;
}

export interface PlayerHistory {
  /** 由新到舊。 */
  records: GameRecord[];
  /** 平均只算已結束的活動，進行中的分數還會變。 */
  finishedCount: number;
  /** 已結束活動的總分 ÷ 參加次數；還沒有為 null。 */
  average: number | null;
}

export function getPlayerHistory(games: PlayedGame[]): PlayerHistory {
  const records = games
    .map(({ gameNo, playDate, title, isFinished, rounds }): GameRecord => {
      const played = rounds.filter((round) => round.setsPlayed > 0);
      const last = Math.max(0, ...played.map((round) => round.roundNo));
      return {
        gameNo,
        playDate,
        title,
        isFinished,
        byRound: Array.from(
          { length: last },
          (_, index) =>
            played.find((round) => round.roundNo === index + 1)?.points ?? null,
        ),
        points: played.reduce((sum, round) => sum + round.points, 0),
      };
    })
    // 排進名單但一局都沒打到，不算參加。
    .filter((record) => record.byRound.length > 0)
    .toSorted((a, b) => b.gameNo - a.gameNo);
  const finished = records.filter((record) => record.isFinished);
  const total = finished.reduce((sum, record) => sum + record.points, 0);
  return {
    records,
    finishedCount: finished.length,
    average: finished.length > 0 ? total / finished.length : null,
  };
}
