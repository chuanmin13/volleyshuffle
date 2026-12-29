import type { Gender } from '../../domain/types';

/** 男女的顏色圓點，方便快速辨認；同時提供文字給螢幕報讀軟體。 */
export function GenderDot({ gender }: { gender: Gender }) {
  return (
    <span
      className={`inline-block size-2 shrink-0 rounded-full ${gender === 'F' ? 'bg-pink' : 'bg-sky'}`}
    >
      <span className="sr-only">{gender === 'F' ? '女，' : '男，'}</span>
    </span>
  );
}
