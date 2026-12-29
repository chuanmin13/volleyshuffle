import { expect, it } from 'vitest';
import { getPlayerHistory, type PlayedGame } from './playerHistory';

const game = (
  gameNo: number,
  rounds: (number | null)[],
  isFinished = true,
): PlayedGame => ({
  gameNo,
  playDate: `2026-12-${gameNo}`,
  title: '',
  isFinished,
  rounds: rounds.map((points, index) => ({
    roundNo: index + 1,
    points: points ?? 0,
    setsPlayed: points === null ? 0 : 2,
  })),
});

it('由新到舊列出參加過的活動，平均只算已結束的', () => {
  const history = getPlayerHistory([
    game(10, [50, 48, 45]),
    game(12, [40], false),
    game(11, [null, 47, 43]),
  ]);
  expect(history.records.map((r) => [r.gameNo, r.byRound, r.points])).toEqual([
    [12, [40], 40],
    [11, [null, 47, 43], 90],
    [10, [50, 48, 45], 143],
  ]);
  expect(history.finishedCount).toBe(2);
  expect(history.average).toBe(116.5);
});

it('一局都沒打到不算參加，沒有紀錄時沒有平均', () => {
  expect(getPlayerHistory([game(10, [null, null]), game(11, [])])).toEqual({
    records: [],
    finishedCount: 0,
    average: null,
  });
});
