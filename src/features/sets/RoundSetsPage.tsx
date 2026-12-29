import { useState } from 'react';
import { Navigate, useParams } from 'react-router';
import { isRoundComplete } from '../../domain/matchups';
import type { GameSetScore, SetNo } from '../../domain/types';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { NotFoundPage } from '../../shared/ui/NotFoundPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import { FinishGame } from '../games/FinishGame';
import { useSaveSetScoreMutation } from '../games/gamesApi';
import { RoundNav } from '../games/RoundNav';
import { getRoundPath, getTeamNames } from '../games/roundView';
import { useGame } from '../games/useGame';
import { RoundLineupEditor } from './RoundLineupEditor';
import type { SaveOutcome } from './SetCard';
import { SetsBoard } from './SetsBoard';

export function RoundSetsPage() {
  const { group, game, rounds, isRefreshing } = useGame();
  const roundNo = Number(useParams().roundNo);
  const round = rounds.find((item) => item.roundNo === roundNo);
  const next = rounds.find((item) => item.roundNo === roundNo + 1);
  const [saveSetScore] = useSaveSetScoreMutation();
  const [isEditingLineup, setIsEditingLineup] = useState(false);
  const gamePath = `/g/${group.slug}/${game.gameNo}`;

  if (!round) return isRefreshing ? <LoadingPage /> : <NotFoundPage />;
  if (round.status === 'drawing') {
    return isRefreshing ? (
      <LoadingPage />
    ) : (
      <Navigate to={`${gamePath}/r/${roundNo}/draw`} replace />
    );
  }

  const roundId = round.id;
  const isFinished = game.status === 'finished';
  // 從最後打過的一輪結束活動；後面只有還沒開打的那一輪時也可以。
  const canFinish = !isFinished && (!next || next.status === 'drawing');

  async function handleSave(
    setNo: SetNo,
    score: GameSetScore,
    confirmReset: boolean,
  ): Promise<SaveOutcome> {
    const { error } = await saveSetScore({
      gameId: game.id,
      roundId,
      setNo,
      score,
      confirmReset,
    });
    if (!error) return { status: 'saved' };
    if (error.code === 'WINNER_CHANGED') return { status: 'needsConfirm' };
    return { status: 'failed', message: error.message ?? '請再試一次' };
  }

  return (
    <>
      <PageHeader
        back={{ to: `/g/${group.slug}`, label: group.name }}
        title={`第 ${round.roundNo} 輪對戰`}
        isCompact={isEditingLineup && !isFinished}
      />
      <RoundNav current={round.roundNo} />
      {isEditingLineup && !isFinished ? (
        <RoundLineupEditor
          key={round.id}
          round={round}
          onClose={() => setIsEditingLineup(false)}
        />
      ) : (
        <SetsBoard
          key={round.id}
          setTeams={[0, 1, 2].map((index) => getTeamNames(round, index))}
          scores={round.scores}
          isReadOnly={isFinished}
          onSave={handleSave}
        >
          <div className="mt-4 flex flex-col gap-3">
            {next && (
              <ButtonLink to={getRoundPath(gamePath, next)}>
                前往第 {next.roundNo} 輪
              </ButtonLink>
            )}
            {!next && !isFinished && isRoundComplete(round.scores) && (
              <ButtonLink to={`${gamePath}/r/${round.roundNo + 1}/prepare`}>
                準備第 {round.roundNo + 1} 輪
              </ButtonLink>
            )}
            {!isFinished && (
              <Button variant="secondary" onClick={() => setIsEditingLineup(true)}>
                調整本輪隊伍名單
              </Button>
            )}
            {canFinish && <FinishGame />}
          </div>
        </SetsBoard>
      )}
    </>
  );
}
