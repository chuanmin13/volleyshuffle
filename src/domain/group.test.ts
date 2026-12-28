import { expect, it } from 'vitest';
import { validateGroup } from './group';

it('檢查場名與網址 ID', () => {
  expect(validateGroup({ name: '週五排球', slug: 'friday-play' })).toEqual({});
  expect(validateGroup({ name: '  ', slug: 'ab' })).toHaveProperty('name');
  expect(validateGroup({ name: '字'.repeat(31), slug: 'abc' })).toHaveProperty('name');
  for (const slug of ['ab', 'A-play', 'my play', 'a/b', '週五', 'a'.repeat(31)]) {
    expect(validateGroup({ name: '場', slug }), slug).toHaveProperty('slug');
  }
});
