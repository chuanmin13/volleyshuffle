import { useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import type { Round } from '../games/gamesApi';
import { RoundNav } from '../games/RoundNav';
import { useGame } from '../games/useGame';
import { DrawModeSwitch } from './DrawModeSwitch';
import { PlayerDraw } from './PlayerDraw';
import { TeamDraw } from './TeamDraw';
import { useDrawMode } from './useDrawMode';

export function DrawPage() {
  const { group, game, rounds, isRefreshing } = useGame();
  const roundNo = Number(useParams().roundNo);
  const round = rounds.find((item) => item.roundNo === roundNo);
  const gamePath = `/g/${group.slug}/${game.gameNo}`;

  if (round?.status === 'drawing' && game.status === 'active')
    return <DrawRound key={round.roundNo} round={round} />;
  // 確認隊伍後狀態會立刻改變，直接前往對戰表。
  if (round && round.status !== 'drawing') {
    return <Navigate to={`${gamePath}/r/${roundNo}/sets`} replace />;
  }
  return isRefreshing ? <LoadingPage /> : <Navigate to={gamePath} replace />;
}

/** 兩種抽籤方式共用的外框，切換時只換中間的內容。 */
function DrawRound({ round }: { round: Round }) {
  const { group } = useGame();
  const { mode: preferred, changeMode } = useDrawMode(group.id);
  const [isEditingLineup, setIsEditingLineup] = useState(false);
  const isPlayerStarted = round.teams.some((team) =>
    team.slots.some((slot) => slot.drawnCard !== null),
  );
  const isStarted = round.teams.some((team) => team.label !== null);
  // 抽了第一張就固定，以資料庫的狀態為準。
  const mode = isStarted ? (isPlayerStarted ? 'player' : 'team') : preferred;

  return (
    <>
      <PageHeader
        back={{ to: `/g/${group.slug}`, label: group.name }}
        title={`第 ${round.roundNo} 輪抽籤`}
        isCompact
      />
      <RoundNav current={round.roundNo} />
      <main className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 pt-2 pb-8 sm:px-6">
        {!isEditingLineup && (
          <DrawModeSwitch mode={mode} isLocked={isStarted} onChange={changeMode} />
        )}
        <div key={mode} className="flex flex-col gap-2 motion-safe:animate-fade-in">
          {mode === 'player' ? (
            <PlayerDraw round={round} />
          ) : (
            <TeamDraw
              round={round}
              isEditingLineup={isEditingLineup}
              onEditLineup={setIsEditingLineup}
            />
          )}
        </div>
      </main>
    </>
  );
}
