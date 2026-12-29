import { expect, it } from 'vitest';
import { getGameName, validateGameTitle } from './gameName';

it('名稱預設是日期，有文字才接在後面', () => {
  expect(getGameName({ playDate: '2027-01-03', title: '' })).toBe('2027/01/03');
  expect(getGameName({ playDate: '2027-01-03' })).toBe('2027/01/03');
  expect(getGameName({ playDate: '2027-01-03', title: null })).toBe('2027/01/03');
  expect(getGameName({ playDate: '2027-01-03', title: '新年場' })).toBe('2027/01/03 新年場');
});

it('文字可以留空，最多 20 個字', () => {
  expect(validateGameTitle('  ')).toBe('');
  expect(validateGameTitle('字'.repeat(20))).toBe('');
  expect(validateGameTitle('字'.repeat(21))).not.toBe('');
});
