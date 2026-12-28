import type { GameSetScore, Matchup, RoundScores, SetNo } from './types';

export function isValidScore({ home, away }: GameSetScore): boolean {
  return (
    Number.isInteger(home) &&
    Number.isInteger(away) &&
    home >= 0 &&
    away >= 0 &&
    home !== away
  );
}

/** 第一局 A vs B；第二局 C vs 勝隊；第三局 C vs 敗隊。第一局未完成時，後兩局為 null。 */
export function getMatchup(setNo: SetNo, scores: RoundScores): Matchup | null {
  if (setNo === 1) return { home: 'A', away: 'B' };
  const first = scores[0];
  if (!first) return null;
  const aWon = first.home > first.away;
  return { home: 'C', away: (setNo === 2) === aWon ? 'A' : 'B' };
}

/** 還沒填比分、要先完成的前面局次；可以填這一局時為 null。 */
export function getBlockingSet(setNo: SetNo, scores: RoundScores): SetNo | null {
  const index = scores.slice(0, setNo - 1).findIndex((score) => score === null);
  return index === -1 ? null : ((index + 1) as SetNo);
}

export type SaveScoreResult =
  | { ok: true; scores: RoundScores }
  | { ok: false; reason: 'INVALID_SCORE' | 'SET_NOT_READY' | 'WINNER_CHANGED' };

/** 規則與資料庫的 save_set_score 相同。改變第一局勝隊會清空後兩局，需先確認。 */
export function saveScore(
  scores: RoundScores,
  setNo: SetNo,
  score: GameSetScore,
  confirmReset = false,
): SaveScoreResult {
  if (!isValidScore(score)) return { ok: false, reason: 'INVALID_SCORE' };
  if (!getMatchup(setNo, scores)) return { ok: false, reason: 'SET_NOT_READY' };

  const next: RoundScores = [...scores];
  next[setNo - 1] = score;

  const before = getMatchup(2, scores);
  if (setNo === 1 && before && before.away !== getMatchup(2, next)?.away) {
    if ((scores[1] || scores[2]) && !confirmReset) {
      return { ok: false, reason: 'WINNER_CHANGED' };
    }
    next[1] = null;
    next[2] = null;
  }
  return { ok: true, scores: next };
}

export function isRoundComplete(scores: RoundScores): boolean {
  return scores.every((score) => score !== null);
}
