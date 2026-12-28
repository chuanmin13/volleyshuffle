import { useState, type ReactNode } from 'react';
import {
  DRAW_INDEXES,
  getNextRoster,
  type DrawIndex,
  type DrawLink,
} from '../../domain/draw';
import type { RoundSlot } from '../games/gamesApi';
import { TEAM_BACKGROUND } from '../../shared/teamStyles';
import { CARD_DESIGNS, pickCardDesigns } from './cardDesigns';
import { DrawLines } from './DrawLines';

interface DrawBoardProps {
  rosters: { slots: RoundSlot[]; points: number; newcomers: number }[];
  links: DrawLink[];
  /** 決定卡背圖案，每次抽籤不同。 */
  designSeed: string;
  isBusy: boolean;
  onDraw: (roster: DrawIndex, card: DrawIndex) => void;
}

/** 連連看抽籤：左邊選名單，右邊翻卡。 */
export function DrawBoard({
  rosters,
  links,
  designSeed,
  isBusy,
  onDraw,
}: DrawBoardProps) {
  const designs = pickCardDesigns(designSeed);
  const [choice, setChoice] = useState<DrawIndex>(0);
  // 選取的名單抽完後，自動換成下一張還沒抽的。
  const isDrawn = links.some((link) => link.roster === choice);
  const selected = isDrawn ? getNextRoster(links, choice) : choice;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_72px_88px] sm:grid-cols-1 sm:grid-rows-[auto_80px_auto]">
      <div className="grid grid-rows-3 gap-4 sm:grid-cols-3 sm:grid-rows-1">
        {DRAW_INDEXES.map((index) => {
          const label = links.find((link) => link.roster === index)?.label;
          const { slots, points, newcomers } = rosters[index];
          const females = slots.filter((slot) => slot.gender === 'F').length;
          const isSelected = selected === index;
          const status = label ? `${label} 隊` : isSelected ? '選取中' : '點選名單';
          const color = label
            ? `${TEAM_BACKGROUND[label]} text-ink`
            : isSelected
              ? 'bg-line text-ink'
              : 'bg-panel text-line';
          return (
            <button
              key={index}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                if (!label) setChoice(index);
              }}
              className={`relative min-h-35 p-3 text-left ${color}`}
            >
              <span className="flex justify-between gap-1 text-[13px]">
                <span className="font-bold">{status}</span>
                <span>女 {females}</span>
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
                <span>{points} 分</span>
                {newcomers > 0 && <Tag>{newcomers} 人剛加入</Tag>}
              </span>
              <span className="mt-1 grid grid-cols-2 text-[15px] leading-7 font-bold">
                {slots.map((slot) => (
                  <span
                    key={slot.slotNo}
                    className={`truncate ${slot.playerId ? '' : 'w-fit border border-dashed border-current px-1.5 leading-6'}`}
                  >
                    {slot.name}
                  </span>
                ))}
              </span>
              {isSelected && (
                <>
                  <span
                    aria-hidden="true"
                    className="absolute top-1/2 left-full -translate-y-1/2 border-y-[15px] border-l-[16px] border-y-transparent border-l-line sm:hidden"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute top-full left-1/2 -translate-x-1/2 border-x-[15px] border-t-[16px] border-x-transparent border-t-line max-sm:hidden"
                  />
                </>
              )}
            </button>
          );
        })}
      </div>

      <DrawLines
        links={links}
        direction="horizontal"
        className="h-full w-full sm:hidden"
      />
      <DrawLines
        links={links}
        direction="vertical"
        className="h-full w-full max-sm:hidden"
      />

      <div className="grid grid-rows-3 gap-4 sm:grid-cols-3 sm:grid-rows-1 sm:justify-items-center">
        {DRAW_INDEXES.map((index) => {
          const label = links.find((link) => link.card === index)?.label;
          return label ? (
            <div
              key={`${index}-open`}
              className={`flex w-22 items-center justify-center font-display text-[40px] text-ink motion-safe:animate-flip sm:h-35 ${TEAM_BACKGROUND[label]}`}
            >
              {label}
            </div>
          ) : (
            <button
              key={index}
              type="button"
              aria-label={`翻開第 ${index + 1} 張卡`}
              disabled={isBusy}
              onClick={() => {
                if (selected !== null) onDraw(selected, index);
              }}
              className="flex w-22 items-center justify-center border-4 border-line bg-cobalt disabled:opacity-70 sm:h-35"
            >
              <svg aria-hidden="true" viewBox="0 0 80 80" className="size-20 p-1">
                {CARD_DESIGNS[designs[index]].art}
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 說明這隊總分較低的原因，用反色讓人一眼看到。 */
function Tag({ children }: { children: ReactNode }) {
  return <span className="bg-pink px-1.5 font-bold text-ink">{children}</span>;
}
