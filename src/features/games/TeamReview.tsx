import { useEffect } from 'react';
import { TEAM_SIZE, toSlots, type RosterDraft } from '../../domain/roster';
import { TEAM_BACKGROUND, TEAM_LABELS } from '../../shared/teamStyles';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { GenderDot } from '../../shared/ui/GenderDot';
import type { Player } from '../players/playersApi';
import { useStartFirstRoundMutation } from './gamesApi';
import { useGame } from './useGame';

interface TeamReviewProps {
  players: Player[];
  roster: RosterDraft;
  /** 回去修改名單的網址。 */
  editPath: string;
  onStarted: () => void;
}

/** 開活動第三步：攤開三隊名單確認，再開始第一輪。 */
export function TeamReview({ players, roster, editPath, onStarted }: TeamReviewProps) {
  const { game } = useGame();
  const [startRound, { isLoading, error }] = useStartFirstRoundMutation();
  const byId = new Map(players.map((player) => [player.id, player]));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  async function handleStart() {
    const result = await startRound({ gameId: game.id, slots: toSlots(roster) });
    if (!result.error) onStarted();
  }

  return (
    <main className="mx-auto flex max-w-[1000px] flex-col gap-4 px-4 pt-4 pb-8 sm:px-6">
      <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {TEAM_LABELS.map((label) => (
          <section
            key={label}
            aria-label={`${label} 隊`}
            className={`p-2 ${TEAM_BACKGROUND[label]}`}
          >
            <h2 className="flex justify-between px-1 pb-1.5 leading-6 font-bold text-ink">
              <span>{label} 隊</span>
              <span>{roster[label].length} 人</span>
            </h2>
            <ol className="grid grid-cols-3 gap-2 sm:grid-cols-1">
              {Array.from({ length: TEAM_SIZE }, (_, index) => {
                const player = byId.get(roster[label][index]);
                return (
                  <li
                    key={index}
                    className="flex min-h-10 items-center gap-2 bg-ink px-2.5 py-1 text-[15px] leading-5 font-bold"
                  >
                    {player && <GenderDot gender={player.gender} />}
                    <span className="min-w-0 break-all">{player?.name ?? '補位'}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
      {error && <ErrorPanel error={error} />}
      <Button onClick={handleStart} disabled={isLoading}>
        開始第一輪
      </Button>
      <ButtonLink to={editPath} variant="secondary">
        修改名單
      </ButtonLink>
    </main>
  );
}
