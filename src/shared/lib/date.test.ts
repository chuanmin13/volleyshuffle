import { expect, it } from 'vitest';
import { formatDayTitle, getMonthCells, getToday, getWeekday, shiftMonth } from './date';

it('今天以手機時區為準', () => {
  expect(getToday(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
});

it('計算星期和月份，跨年也正確', () => {
  expect(getWeekday('2026-12-31')).toBe(4);
  expect(getWeekday('2027-01-03')).toBe(0);
  expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  expect(shiftMonth('2026-01', -1)).toBe('2025-12');
});

it('月曆從星期一開始，天數包含閏年', () => {
  const december = getMonthCells('2026-12');
  expect(december.slice(0, 3)).toEqual([null, '2026-12-01', '2026-12-02']);
  expect(december.at(-1)).toBe('2026-12-31');
  expect(getMonthCells('2028-02').at(-1)).toBe('2028-02-29');
  expect(getMonthCells('2026-11').indexOf('2026-11-01')).toBe(6);
  expect(formatDayTitle('2027-01-03')).toBe('1月3日（日）');
});
