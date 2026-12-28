import { expect, it } from 'vitest';
import { toSummaryText } from './summary';

it('產生名次表，同分並列', () => {
  const names = new Map([['a', { name: '小安' }], ['b', { name: '阿哲' }]]);
  expect(
    toSummaryText('週五排球 2026/12/28', [
      { playerId: 'a', rank: 1, points: 148 },
      { playerId: 'b', rank: 1, points: 148 },
    ], names),
  ).toBe('週五排球 2026/12/28\n1. 小安 148\n1. 阿哲 148');
});
