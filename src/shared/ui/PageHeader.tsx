import { Link } from 'react-router';
import { VOLLEYBALL_OUTLINE, VOLLEYBALL_SEAMS } from './volleyballPaths';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  /** 上一層頁面，例如從活動回到場首頁。 */
  back?: { to: string; label: string };
}

export function PageHeader({ eyebrow, title, back }: PageHeaderProps) {
  return (
    <header>
      <div className="relative h-34 overflow-hidden bg-pink text-ink landscape:max-sm:h-24">
        <svg
          aria-hidden="true"
          viewBox="0 0 390 136"
          className="absolute top-0 right-0 h-full w-auto max-w-none max-[375px]:-right-16"
        >
          <path d="M214 136 390 26v110z" className="fill-cobalt" />
          <path d="M206 140 396 21" className="stroke-line" strokeWidth="9" />
          <path d="m300-4 36 62" className="stroke-line" strokeWidth="5" />
          <ellipse cx="292" cy="112" rx="34" ry="10" className="fill-ink" />
          <g transform="translate(227.2 37.2) scale(3.4)">
            <path d="M12 12a13 13 0 0 1 0-10A10 10 0 0 1 20.66 17 13 13 0 0 0 12 12z" className="fill-team-a" />
            <path d="M12 12a13 13 0 0 1 8.66 5A10 10 0 0 1 3.34 17 13 13 0 0 0 12 12z" className="fill-team-b" />
            <path d="M12 12a13 13 0 0 1-8.66 5A10 10 0 0 1 12 2 13 13 0 0 0 12 12z" className="fill-team-c" />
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
          {back ? (
            <Link
              to={back.to}
              className="-ml-2 flex min-h-11 w-fit max-w-[60%] items-center gap-2 px-2 text-[15px] font-bold focus-visible:outline-ink"
            >
              <span
                aria-hidden="true"
                className="shrink-0 border-y-6 border-r-8 border-y-transparent border-r-ink"
              />
              <span className="truncate">{back.label}</span>
            </Link>
          ) : (
            <p className="text-[15px] font-bold">{eyebrow}</p>
          )}
          <h1 className="text-[30px] leading-10 font-black">{title}</h1>
        </div>
      </div>
      <div aria-hidden="true" className="checker h-4" />
    </header>
  );
}
