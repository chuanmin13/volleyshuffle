import { Link } from 'react-router';
import type { Gender } from '../../domain/types';
import { GenderDot } from '../../shared/ui/GenderDot';

/** 小卡排成多欄，手機一列約 3 人。 */
export const PLAYER_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(6.25rem,1fr))] gap-2';

const CARD =
  'flex min-h-11 w-full items-center gap-2 border px-2.5 py-1 text-left text-[15px] leading-5 font-bold';

interface Person {
  name: string;
  gender: Gender;
}

interface PlayerCardProps {
  player: Person;
  /** 可以選取時才傳；選取後顯示第幾位。 */
  order?: number | null;
  onClick: () => void;
}

export function PlayerCard({ player, order, onClick }: PlayerCardProps) {
  const isPicked = order !== undefined && order !== null;
  return (
    <button
      type="button"
      aria-pressed={order === undefined ? undefined : isPicked}
      onClick={onClick}
      className={`${CARD} ${isPicked ? 'border-team-a bg-panel inset-ring inset-ring-team-a' : 'border-line/40 bg-panel'}`}
    >
      <CardContent player={player} />
      {isPicked && (
        <span aria-hidden="true" className="text-[15px] font-black text-team-a">
          {order}
        </span>
      )}
    </button>
  );
}

/** 前往球員詳細頁的小卡。 */
export function PlayerLink({ player, to }: { player: Person; to: string }) {
  return (
    <Link to={to} className={`${CARD} border-line/40 bg-panel`}>
      <CardContent player={player} />
    </Link>
  );
}

function CardContent({ player }: { player: Person }) {
  return (
    <>
      <GenderDot gender={player.gender} />
      <span className="min-w-0 flex-1 break-all">{player.name}</span>
    </>
  );
}
