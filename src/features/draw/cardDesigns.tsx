import type { ReactNode } from 'react';
import { createRandom, shuffle } from '../../domain/balance/random';

const LINE = 'fill-line';
const HOLE = 'fill-cobalt';
/** 畫在米白色塊上的細節，例如眼睛和嘴巴。 */
const DETAIL = {
  fill: 'none',
  className: 'stroke-cobalt',
  strokeWidth: 4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;
const STROKE = {
  fill: 'none',
  className: 'stroke-line',
  strokeWidth: 8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

function around(count: number, draw: (angle: number) => ReactNode) {
  return Array.from({ length: count }, (_, i) => draw((360 / count) * i));
}

/** 卡背圖案，畫布為 80×80。圖案和抽到的字母無關。 */
export const CARD_DESIGNS: { name: string; art: ReactNode }[] = [
  {
    name: '星芒',
    art: (
      <path
        d="m40 6 6 18 16-10-6 18 18 6-18 6 6 18-16-10-6 18-6-18-16 10 6-18-18-6 18-6-6-18 16 10z"
        className={LINE}
      />
    ),
  },
  {
    name: '波浪',
    art: (
      <path
        d="M16 18c8-14 16-14 24 0s16 14 24 0M16 40c8-14 16-14 24 0s16 14 24 0M16 62c8-14 16-14 24 0s16 14 24 0"
        {...STROKE}
      />
    ),
  },
  {
    name: '小花',
    art: (
      <>
        {around(6, (angle) => (
          <circle
            key={angle}
            cx="40"
            cy="19"
            r="13"
            transform={`rotate(${angle} 40 40)`}
            className={LINE}
          />
        ))}
        <circle cx="40" cy="40" r="18" className={LINE} />
        <circle cx="40" cy="40" r="9" className={HOLE} />
      </>
    ),
  },
  {
    name: '太陽',
    art: (
      <>
        {around(8, (angle) => (
          <path
            key={angle}
            d="M40 5v7"
            transform={`rotate(${angle} 40 40)`}
            {...STROKE}
            strokeWidth="7"
          />
        ))}
        <circle cx="40" cy="40" r="21" className={LINE} />
        <path d="M33 36v1M47 36v1M32 45c4 6 12 6 16 0" {...DETAIL} />
      </>
    ),
  },
  {
    name: '愛心',
    art: (
      <path
        d="M40 70C16 54 8 42 8 29 8 18 16 11 25 11c7 0 12 4 15 10 3-6 8-10 15-10 9 0 17 7 17 18 0 13-8 25-32 41z"
        className={LINE}
      />
    ),
  },
  {
    name: '彩虹',
    art: (
      <path
        d="M10 60V46a30 30 0 0 1 60 0v14M24 60V46a16 16 0 0 1 32 0v14M40 60V46"
        {...STROKE}
      />
    ),
  },
  {
    name: '雲朵',
    art: (
      <>
        <path
          d="M22 60a15 15 0 0 1-2-30 21 21 0 0 1 39-4 17 17 0 0 1 1 34z"
          className={LINE}
        />
        <path d="M31 40v1M49 40v1M36 48c3 3 5 3 8 0" {...DETAIL} />
      </>
    ),
  },
  {
    name: '香菇',
    art: (
      <>
        <path d="M29 44h22l3 22c0 5-4 7-14 7s-14-2-14-7z" className={LINE} />
        <path
          d="M6 44C6 22 20 8 40 8s34 14 34 36c0 5-4 7-8 7H14c-4 0-8-2-8-7z"
          className={LINE}
        />
        <circle cx="40" cy="24" r="7" className={HOLE} />
        <circle cx="21" cy="36" r="5" className={HOLE} />
        <circle cx="59" cy="36" r="5" className={HOLE} />
        <path d="M27 53h26" {...DETAIL} strokeWidth="3" />
      </>
    ),
  },
  {
    name: '幽靈',
    art: (
      <>
        <path d="M14 72V36a26 26 0 0 1 52 0v36l-9-7-8 7-9-7-9 7-8-7z" className={LINE} />
        <path d="M31 36v3M49 36v3" {...DETAIL} strokeWidth="6" />
        <circle cx="40" cy="50" r="4" className={HOLE} />
      </>
    ),
  },
  {
    name: '皇冠',
    art: (
      <>
        <path d="m10 24 16 14 14-24 14 24 16-14-7 42H17z" className={LINE} />
        <circle cx="10" cy="20" r="5" className={LINE} />
        <circle cx="40" cy="11" r="5" className={LINE} />
        <circle cx="70" cy="20" r="5" className={LINE} />
        <path d="M23 56h34" {...DETAIL} />
      </>
    ),
  },
  {
    name: '閃電',
    art: <path d="M48 4 14 46h20l-6 30 38-44H44z" className={LINE} />,
  },
  {
    name: '貓咪',
    art: (
      <>
        <path
          d="M12 12c0-4 3-5 6-3l12 9c6-2 14-2 20 0l12-9c3-2 6-1 6 3v32c0 17-12 26-28 26S12 61 12 44z"
          className={LINE}
        />
        <path d="M28 38v3M52 38v3" {...DETAIL} strokeWidth="6" />
        <path d="M40 48v3m0 0c-2 5-8 5-9 1m9-1c2 5 8 5 9 1" {...DETAIL} strokeWidth="3" />
      </>
    ),
  },
];

/** 依種子挑圖案，相鄰的不重複；同一次抽籤重新整理後不會變。 */
export function pickCardDesigns(seed: string, count = 3): number[] {
  let hash = 0;
  for (const char of seed) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  const order = shuffle([...CARD_DESIGNS.keys()], createRandom(hash));
  return Array.from({ length: count }, (_, index) => order[index % order.length]);
}
