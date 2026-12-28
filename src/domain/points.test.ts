import { expect, it } from 'vitest';
import { calculatePoints, rankPlayers, type PlayedRound } from './points';

const round1: PlayedRound = {
  teams: { A: ['a'], B: ['b'], C: ['c'] },
  scores: [
    { home: 25, away: 20 }, // A:B
    { home: 22, away: 25 }, // C:A
    { home: 25, away: 23 }, // C:B
  ],
};

it('隊伍得分累積為個人積分', () => {
  expect(calculatePoints([round1])).toEqual([
    { playerId: 'a', points: 50, setsPlayed: 2, byRound: [50] },
    { playerId: 'b', points: 43, setsPlayed: 2, byRound: [43] },
    { playerId: 'c', points: 47, setsPlayed: 2, byRound: [47] },
  ]);
});

it('跨輪累積，未出賽的輪次為 null', () => {
  const round2: PlayedRound = {
    teams: { A: ['b'], B: ['a'], C: ['late'] },
    scores: [{ home: 25, away: 10 }, null, null],
  };
  const points = calculatePoints([round1, round2]);
  expect(points.find((p) => p.playerId === 'a')).toMatchObject({
    points: 60,
    setsPlayed: 3,
    byRound: [50, 10],
  });
  expect(points.find((p) => p.playerId === 'late')?.byRound).toEqual([null, 0]);
  expect(points.find((p) => p.playerId === 'c')?.byRound).toEqual([47, null]);
});

it('同分並列名次', () => {
  const base = { setsPlayed: 2, byRound: [] };
  const ranked = rankPlayers([
    { playerId: 'x', points: 40, ...base },
    { playerId: 'y', points: 50, ...base },
    { playerId: 'z', points: 50, ...base },
  ]);
  expect(ranked.map((p) => [p.playerId, p.rank])).toEqual([
    ['y', 1],
    ['z', 1],
    ['x', 3],
  ]);
});

it('中途換人：已打完的局依當時名單計分', () => {
  const round: PlayedRound = {
    ...round1,
    teams: { A: ['b'], B: ['a'], C: ['c', 'sub'] },
    setTeams: [{ A: ['a', 'left'], B: ['b'], C: ['c'] }, null, null],
  };
  const points = new Map(calculatePoints([round]).map((p) => [p.playerId, p]));
  expect(points.get('left')).toMatchObject({ points: 25, setsPlayed: 1, byRound: [25] });
  expect(points.get('a')).toMatchObject({ points: 25 + 23, setsPlayed: 2 });
  expect(points.get('b')).toMatchObject({ points: 20 + 25, setsPlayed: 2 });
  expect(points.get('sub')).toMatchObject({ points: 47, setsPlayed: 2 });
});
