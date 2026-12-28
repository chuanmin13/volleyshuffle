import type { Gender } from '../../domain/types';
import { GenderDot } from '../../shared/ui/GenderDot';

interface PlayerChipsProps {
  title: string;
  players: { id: string; name: string; gender: Gender }[];
  onPick: (playerId: string) => void;
}

/** 點一下就加入的球員清單，沒有球員時不顯示。 */
export function PlayerChips({ title, players, onPick }: PlayerChipsProps) {
  if (players.length === 0) return null;
  return (
    <div>
      <h3 className="mb-2 font-black">{title}</h3>
      <ul className="flex flex-wrap gap-2">
        {players.map((player) => (
          <li key={player.id}>
            <button
              type="button"
              onClick={() => onPick(player.id)}
              className="flex min-h-11 items-center gap-2 border border-line/40 bg-panel px-3 text-[15px] font-bold"
            >
              <GenderDot gender={player.gender} />
              {player.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
