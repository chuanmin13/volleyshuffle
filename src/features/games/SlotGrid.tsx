import type { TeamLabel } from '../../domain/types';
import { TEAM_BACKGROUND } from '../../shared/teamStyles';
import { GenderDot } from '../../shared/ui/GenderDot';
import type { RoundSlot } from './gamesApi';

interface SlotGridProps {
  slots: RoundSlot[];
  /** 已抽到的字母，依名單順序；還沒抽籤時不傳。 */
  labels?: (TeamLabel | null)[];
  picked: number | null;
  isDisabled: boolean;
  onPick: (slot: RoundSlot) => void;
}

/** 三隊的 18 個位置，點一下選取。 */
export function SlotGrid({ slots, labels, picked, isDisabled, onPick }: SlotGridProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {[1, 2, 3].map((team) => {
        const label = labels?.[team - 1];
        const title = label ? `${label} 隊` : `第 ${team} 張名單`;
        return (
          <section key={team} aria-label={title}>
            {label && (
              <h2 className={`px-3 py-2 font-bold text-ink ${TEAM_BACKGROUND[label]}`}>{title}</h2>
            )}
            <ul className="grid grid-cols-2 gap-2 bg-panel p-2">
              {slots
                .filter((slot) => slot.draftTeam === team)
                .map((slot) => (
                  <li key={slot.slotNo}>
                    <button
                      type="button"
                      aria-pressed={picked === slot.slotNo}
                      onClick={() => onPick(slot)}
                      disabled={isDisabled}
                      className={`flex min-h-11 w-full items-center gap-2 border px-3 text-[15px] font-bold ${
                        picked === slot.slotNo
                          ? 'border-line bg-line/15'
                          : 'border-line/40 bg-ink'
                      }`}
                    >
                      {slot.gender && <GenderDot gender={slot.gender} />}
                      <span className="truncate">{slot.name}</span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
