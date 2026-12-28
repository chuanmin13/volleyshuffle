import type { DrawLink } from '../../domain/draw';
import { TEAM_STROKE } from '../../shared/teamStyles';

interface DrawLinesProps {
  links: DrawLink[];
  direction: 'horizontal' | 'vertical';
  className: string;
}

/** 名單與卡片之間的連線。用比例座標拉伸，因此不需要量測畫面。 */
export function DrawLines({ links, direction, className }: DrawLinesProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className={className}
    >
      {links.map(({ roster, card, label }) => {
        const from = ((roster + 0.5) / 3) * 100;
        const to = ((card + 0.5) / 3) * 100;
        const d =
          direction === 'horizontal'
            ? `M0 ${from}C65 ${from} 35 ${to} 100 ${to}`
            : `M${from} 0C${from} 65 ${to} 35 ${to} 100`;
        return (
          <g key={label} fill="none">
            <path d={d} className="stroke-ink" strokeWidth="16" vectorEffect="non-scaling-stroke" />
            <path d={d} className={TEAM_STROKE[label]} strokeWidth="8" vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
    </svg>
  );
}
