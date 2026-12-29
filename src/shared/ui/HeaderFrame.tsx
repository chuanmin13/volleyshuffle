import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { VOLLEYBALL_OUTLINE, VOLLEYBALL_SEAMS } from './volleyballPaths';

/** 上一個頁首的高度。換頁會重新建立頁首，靠它從原本的高度接著變化。 */
let lastIsCompact = false;

interface HeaderFrameProps {
  /** 沒有指定時沿用上一頁的高度，用在載入中的畫面。 */
  isCompact?: boolean;
  children?: ReactNode;
}

/** 頁首的底圖和高度變化。--header 為 1 是一般高度，0 是矮的，所有尺寸都由它計算。 */
export function HeaderFrame({ isCompact, children }: HeaderFrameProps) {
  const ref = useRef<HTMLElement>(null);
  const [initial] = useState(() => lastIsCompact);
  const compact = isCompact ?? initial;

  useLayoutEffect(() => {
    const previous = lastIsCompact;
    lastIsCompact = compact;
    const isReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (previous === compact || isReduced) return;
    ref.current?.animate(
      [{ '--header': previous ? 0 : 1 }, { '--header': compact ? 0 : 1 }],
      {
        duration: 420,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    );
  }, [compact]);

  return (
    <header ref={ref} style={{ '--header': compact ? 0 : 1 } as CSSProperties}>
      <div className="relative h-[calc(4rem+var(--header-extra)*var(--header))] overflow-hidden bg-pink text-ink [--header-extra:4.5rem] landscape:max-sm:[--header-extra:2rem]">
        <svg
          aria-hidden="true"
          viewBox="0 0 390 136"
          className="absolute top-0 right-0 h-full w-auto max-w-none max-[375px]:right-[calc(-4rem*var(--header))]"
        >
          <path d="M214 136 390 26v110z" className="fill-cobalt" />
          <path d="M206 140 396 21" className="stroke-line" strokeWidth="9" />
          <path d="m300-4 36 62" className="stroke-line" strokeWidth="5" />
          <ellipse cx="292" cy="112" rx="34" ry="10" className="fill-ink" />
          <g transform="translate(227.2 37.2) scale(3.4)">
            <path
              d="M12 12a13 13 0 0 1 0-10A10 10 0 0 1 20.66 17 13 13 0 0 0 12 12z"
              className="fill-team-a"
            />
            <path
              d="M12 12a13 13 0 0 1 8.66 5A10 10 0 0 1 3.34 17 13 13 0 0 0 12 12z"
              className="fill-team-b"
            />
            <path
              d="M12 12a13 13 0 0 1-8.66 5A10 10 0 0 1 12 2 13 13 0 0 0 12 12z"
              className="fill-team-c"
            />
            <path
              d={VOLLEYBALL_OUTLINE + VOLLEYBALL_SEAMS}
              fill="none"
              className="stroke-ink"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          </g>
        </svg>
        <div className="relative mx-auto flex h-full max-w-[1200px] flex-col justify-center px-4 sm:px-6">
          {children}
        </div>
      </div>
      <div aria-hidden="true" className="checker h-[calc(0.5rem+0.5rem*var(--header))]" />
    </header>
  );
}
