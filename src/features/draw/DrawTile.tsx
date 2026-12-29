import type { TeamLabel } from '../../domain/types';
import { TEAM_BACKGROUND } from '../../shared/teamStyles';
import { CARD_DESIGNS } from './cardDesigns';

interface DrawTileProps {
  /** 翻開後的結果；還沒抽為 null。 */
  result: { label: TeamLabel; name: string } | null;
  design: number;
  ariaLabel: string;
  isDisabled: boolean;
  onDraw: () => void;
}

/** 個人抽的小卡片。翻開後顯示字母和抽到的人。 */
export function DrawTile({
  result,
  design,
  ariaLabel,
  isDisabled,
  onDraw,
}: DrawTileProps) {
  if (result) {
    return (
      <div
        className={`flex h-11 min-w-0 flex-col items-center justify-center text-ink motion-safe:animate-flip ${TEAM_BACKGROUND[result.label]}`}
      >
        <span className="font-display text-lg leading-5">{result.label}</span>
        <span className="max-w-full truncate px-0.5 text-[13px] leading-4 font-bold">
          {result.name}
        </span>
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={isDisabled}
      onClick={onDraw}
      className="flex h-11 w-full min-w-0 items-center justify-center border-3 border-line bg-cobalt disabled:opacity-60"
    >
      <svg aria-hidden="true" viewBox="0 0 80 80" className="size-9">
        {CARD_DESIGNS[design].art}
      </svg>
    </button>
  );
}
