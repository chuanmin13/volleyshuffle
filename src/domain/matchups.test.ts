import { describe, expect, it } from 'vitest';
import { getBlockingSet, getMatchup, isRoundComplete, saveScore } from './matchups';
import type { RoundScores } from './types';

const empty: RoundScores = [null, null, null];

describe('對戰順序', () => {
  it('第一局完成前，後兩局沒有對手', () => {
    expect(getMatchup(1, empty)).toEqual({ home: 'A', away: 'B' });
    expect(getMatchup(2, empty)).toBeNull();
    expect(getMatchup(3, empty)).toBeNull();
  });

  it.each([
    { score: { home: 25, away: 20 }, winner: 'A', loser: 'B' },
    { score: { home: 20, away: 25 }, winner: 'B', loser: 'A' },
  ])('$winner 勝：C 先打勝隊，再打敗隊', ({ score, winner, loser }) => {
    const scores: RoundScores = [score, null, null];
    expect(getMatchup(2, scores)).toEqual({ home: 'C', away: winner });
    expect(getMatchup(3, scores)).toEqual({ home: 'C', away: loser });
  });
});

it('依序填比分：前面的局沒填完，後面不能填', () => {
  const score = { home: 25, away: 20 };
  expect(getBlockingSet(1, empty)).toBeNull();
  expect(getBlockingSet(3, empty)).toBe(1);
  expect(getBlockingSet(2, [score, null, null])).toBeNull();
  expect(getBlockingSet(3, [score, null, null])).toBe(2);
  expect(getBlockingSet(3, [score, score, null])).toBeNull();
});

describe('儲存比分', () => {
  const full: RoundScores = [
    { home: 25, away: 20 },
    { home: 22, away: 25 },
    { home: 25, away: 23 },
  ];

  it.each([
    { home: 20, away: 20 },
    { home: -1, away: 20 },
    { home: 1.5, away: 20 },
    { home: NaN, away: 20 },
  ])('拒絕無效比分 $home:$away', (score) => {
    expect(saveScore(empty, 1, score)).toEqual({ ok: false, reason: 'INVALID_SCORE' });
  });

  it('第一局未完成，不能存第二局', () => {
    expect(saveScore(empty, 2, { home: 25, away: 20 })).toEqual({
      ok: false,
      reason: 'SET_NOT_READY',
    });
  });

  it('勝隊不變時，保留後兩局', () => {
    const result = saveScore(full, 1, { home: 25, away: 18 });
    expect(result).toEqual({
      ok: true,
      scores: [{ home: 25, away: 18 }, full[1], full[2]],
    });
  });

  it('勝隊改變時，先確認再清空後兩局', () => {
    const score = { home: 20, away: 25 };
    expect(saveScore(full, 1, score)).toEqual({ ok: false, reason: 'WINNER_CHANGED' });
    expect(saveScore(full, 1, score, true)).toEqual({
      ok: true,
      scores: [score, null, null],
    });
  });

  it('判斷三局是否完成', () => {
    expect(isRoundComplete(full)).toBe(true);
    expect(isRoundComplete([full[0], full[1], null])).toBe(false);
  });
});
