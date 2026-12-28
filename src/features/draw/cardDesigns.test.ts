import { expect, it } from 'vitest';
import { CARD_DESIGNS, pickCardDesigns } from './cardDesigns';

it('每次挑三個不同圖案，相同種子結果不變，所有圖案都有機會出現', () => {
  const seen = new Set<number>();
  for (let i = 0; i < 200; i++) {
    const picked = pickCardDesigns(`round-${i}`);
    expect(new Set(picked).size).toBe(3);
    expect(pickCardDesigns(`round-${i}`)).toEqual(picked);
    picked.forEach((index) => seen.add(index));
  }
  expect(seen.size).toBe(CARD_DESIGNS.length);
});
