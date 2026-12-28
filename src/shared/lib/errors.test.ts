import { expect, it } from 'vitest';
import { toAppError } from './errors';

it('已知代碼顯示對應說明，其他錯誤不顯示原始內容', () => {
  expect(toAppError({ message: 'SLUG_TAKEN' }).message).toContain('換一個');
  expect(toAppError({ message: 'relation "x" does not exist' })).toEqual({
    code: 'UNKNOWN',
    message: '連線或伺服器發生問題，請再試一次',
  });
});
