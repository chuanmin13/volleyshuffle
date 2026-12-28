import { useState } from 'react';
import { Navigate, useParams } from 'react-router';
import type { DrawIndex, DrawLink } from '../../domain/draw';
import { createDraft, getUnevenFemales } from '../../domain/nextRound';
import { calculatePoints } from '../../domain/points';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { ConfirmPanel } from '../../shared/ui/ConfirmPanel';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import {
  useConfirmDrawMutation,
  useDrawCardMutation,
  useResetDrawMutation,
  useSaveRoundDraftMutation,
  type Round,
  type RoundSlot,
} from '../games/gamesApi';
import { LineupEditor } from '../games/LineupEditor';
import { getGamePlayers, toPlayedRounds } from '../games/roundView';
import { RoundNav } from '../games/RoundNav';
import { useGame } from '../games/useGame';
import { useSplitTeams } from '../games/useSplitTeams';
import { DrawBoard } from './DrawBoard';

export function DrawPage() {
  const { group, game, rounds, isRefreshing } = useGame();
  const roundNo = Number(useParams().roundNo);
  const round = rounds.find((item) => item.roundNo === roundNo);
  const gamePath = `/g/${group.slug}/${game.gameNo}`;

  if (round?.status === 'drawing' && game.status === 'active')
    return <DrawRound round={round} />;
  // 確認隊伍後狀態會立刻改變，直接前往對戰表。
  if (round && round.status !== 'drawing') {
    return <Navigate to={`${gamePath}/r/${roundNo}/sets`} replace />;
  }
  return isRefreshing ? <LoadingPage /> : <Navigate to={gamePath} replace />;
}

function DrawRound({ round }: { round: Round }) {
  const { group, game, rounds, isRefreshing, refreshRounds } = useGame();
  const [drawCard, drawState] = useDrawCardMutation();
  const [resetDraw, resetState] = useResetDrawMutation();
  /** 重抽次數，讓每次重抽都換一組卡背。 */
  const [redraws, setRedraws] = useState(0);
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const [confirmDraw, confirmState] = useConfirmDrawMutation();
  const [saveRoundDraft, saveState] = useSaveRoundDraftMutation();
  const { split, isSplitting, error: splitError } = useSplitTeams();
  const [isEditingLineup, setIsEditingLineup] = useState(false);
  const [notice, setNotice] = useState('');

  const previous = rounds.filter((item) => item.roundNo < round.roundNo);
  const slots = round.teams.flatMap((team) => team.slots);
  const played = new Map(
    calculatePoints(toPlayedRounds(previous)).map((player) => [player.playerId, player]),
  );
  const rosters = round.teams.map(({ slots: members }) => ({
    slots: members,
    points: members.reduce(
      (sum, slot) => sum + (played.get(slot.playerId ?? '')?.points ?? 0),
      0,
    ),
    newcomers: members.filter(
      (slot) => slot.playerId && !played.get(slot.playerId)?.setsPlayed,
    ).length,
  }));
  const links = round.teams.flatMap((team): DrawLink[] =>
    team.label && team.cardNo
      ? [
          {
            roster: (team.draftTeam - 1) as DrawIndex,
            card: (team.cardNo - 1) as DrawIndex,
            label: team.label,
          },
        ]
      : [],
  );
  const hasGaps =
    slots.some((slot) => slot.playerId === null) ||
    rosters.some((roster) => roster.newcomers > 0);
  const isComplete = links.length === 3;
  const uneven = getUnevenFemales(round.teams.map((team) => team.slots));
  // 重新分隊會換成新的一輪資料，讀到最新內容前先不能操作。
  const isBusy =
    isSplitting ||
    isRefreshing ||
    drawState.isLoading ||
    resetState.isLoading ||
    saveState.isLoading;
  const error =
    drawState.error ?? resetState.error ?? confirmState.error ?? saveState.error;

  function handleDraw(roster: DrawIndex, card: DrawIndex) {
    setNotice('');
    drawCard({
      gameId: game.id,
      roundId: round.id,
      draftTeam: roster + 1,
      cardNo: card + 1,
    });
  }

  function handleConfirm() {
    if (isComplete) confirmDraw({ gameId: game.id, roundId: round.id });
    else setNotice('三張名單都抽完才能確認');
  }

  async function handleReset() {
    setNotice('');
    const result = await resetDraw(round.id);
    if (!result.error) setRedraws((count) => count + 1);
    setIsConfirmingReset(false);
  }

  function handleResplit() {
    const genders = new Map(
      [...getGamePlayers(rounds)].map(([id, { gender }]) => [id, gender]),
    );
    split({
      draft: createDraft(slots),
      genders,
      previous,
      current: round.teams.map((team) => team.slots.map((slot) => slot.playerId)),
    });
  }

  async function handleSaveLineup(next: RoundSlot[]) {
    const result = await saveRoundDraft({ gameId: game.id, slots: next });
    if (result.error) return;
    await refreshRounds();
    setIsEditingLineup(false);
  }

  return (
    <>
      <PageHeader
        back={{ to: `/g/${group.slug}`, label: group.name }}
        title={`第 ${round.roundNo} 輪抽籤`}
      />
      <RoundNav current={round.roundNo} />
      <main className="mx-auto flex max-w-[1200px] flex-col gap-4 px-4 pt-4 pb-8 sm:px-6">
        {error && !isEditingLineup && <ErrorPanel error={error} />}
        {splitError && <ErrorPanel error={{ message: splitError }} />}
        {isEditingLineup ? (
          <LineupEditor
            title="手動換人"
            slots={slots}
            isSaving={saveState.isLoading || isRefreshing}
            error={saveState.error}
            onSave={handleSaveLineup}
            onCancel={() => setIsEditingLineup(false)}
          />
        ) : (
          <>
            <p aria-live="polite" className="text-[15px] font-bold">
              {notice ||
                (isSplitting && '重新分隊中…') ||
                (isComplete ? '三隊都抽完了，確認後開打' : '選一張名單，再翻一張卡')}
            </p>
            {uneven && (
              <p className="text-sm">
                女生人數是 {uneven.join('、')}，沒有平均，因為有綁定或手動換過人。
              </p>
            )}
            {hasGaps && (
              <p className="text-sm">
                有補位或有人剛加入的隊，總分會比較低；分隊時已用平均分補上計算。
              </p>
            )}
            <DrawBoard
              designSeed={`${round.id}:${redraws}`}
              rosters={rosters}
              links={links}
              isBusy={isBusy}
              onDraw={handleDraw}
            />
            <div className="mt-4 w-full sm:mx-auto sm:max-w-md">
              {isConfirmingReset ? (
                <ConfirmPanel
                  message="已抽到的 A/B/C 會全部清掉重抽，名單不變。"
                  confirmLabel="重抽"
                  isPending={resetState.isLoading}
                  onCancel={() => setIsConfirmingReset(false)}
                  onConfirm={handleReset}
                />
              ) : (
                <div className="flex gap-3">
                  <Button
                    variant={isComplete ? 'primary' : 'muted'}
                    onClick={handleConfirm}
                    disabled={confirmState.isLoading}
                    className="flex-1"
                  >
                    {isComplete ? '確認隊伍' : `已抽 ${links.length} / 3`}
                  </Button>
                  {links.length > 0 && (
                    <Button
                      variant="secondary"
                      onClick={() => setIsConfirmingReset(true)}
                      disabled={isBusy || confirmState.isLoading}
                      className="text-sm"
                    >
                      重抽
                    </Button>
                  )}
                </div>
              )}
            </div>
            {links.length === 0 && (
              <div className="grid w-full grid-cols-2 gap-3 sm:mx-auto sm:max-w-md">
                <Button variant="secondary" onClick={handleResplit} disabled={isBusy}>
                  重新分隊
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setIsEditingLineup(true)}
                  disabled={isBusy}
                >
                  手動換人
                </Button>
                <ButtonLink
                  to={`/g/${group.slug}/${game.gameNo}/r/${round.roundNo}/prepare`}
                  variant="secondary"
                  className="col-span-2"
                >
                  回去調整名單和綁定
                </ButtonLink>
              </div>
            )}
          </>
        )}
      </main>
    </>
  );
}
