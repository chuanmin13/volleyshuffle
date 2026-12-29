import { Link } from 'react-router';
import { HeaderFrame } from './HeaderFrame';

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  /** 上一層頁面，例如從活動回到場首頁。 */
  back?: { to: string; label: string };
  /** 需要操作空間的頁面用矮的頁首，例如抽籤和編輯名單。 */
  isCompact?: boolean;
}

export function PageHeader({ eyebrow, title, back, isCompact = false }: PageHeaderProps) {
  return (
    <HeaderFrame isCompact={isCompact}>
      {back ? (
        <Link
          to={back.to}
          className="mt-[calc(-0.25rem*(1-var(--header)))] -ml-2 flex min-h-11 w-fit max-w-[60%] items-center gap-2 px-2 text-[calc(13px+2px*var(--header))] font-bold focus-visible:outline-ink"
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
      <h1
        className={`mt-[calc(-0.75rem*(1-var(--header)))] text-[calc(22px+8px*var(--header))] leading-[calc(28px+12px*var(--header))] font-black ${isCompact ? 'max-w-[65%] truncate' : ''}`}
      >
        {title}
      </h1>
    </HeaderFrame>
  );
}
