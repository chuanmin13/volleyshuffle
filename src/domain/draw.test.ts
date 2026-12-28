import { expect, it } from 'vitest';
import { getNextRoster, type DrawLink } from './draw';

it('自動選下一張未抽的名單', () => {
  const link = (roster: 0 | 1 | 2): DrawLink => ({ roster, card: roster, label: 'A' });
  expect(getNextRoster([link(0)], 0)).toBe(1);
  expect(getNextRoster([link(2)], 2)).toBe(0);
  expect(getNextRoster([link(0), link(1), link(2)], 1)).toBeNull();
});
