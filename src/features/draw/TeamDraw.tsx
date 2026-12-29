import { useState } from 'react';
import type { DrawIndex, DrawLink } from '../../domain/draw';
import { createDraft, getUnevenFemales } from '../../domain/nextRound';
import { calculatePoints } from '../../domain/points';
import { Button } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import {
  useDrawCardMutation,
  useSaveRoundDraftMutation,
  type Round,
  type RoundSlot,
} from '../games/gamesApi';
import { LineupEditor } from '../games/LineupEditor';
import { getGamePlayers, toPlayedRounds } from '../games/roundView';
import { useGame } from '../games/useGame';
import { useSplitTeams } from '../games/useSplitTeams';
import { DrawActions } from './DrawActions';
import { DrawBoard } from './DrawBoard';

interface TeamDrawProps {
  round: Round;
  isEditingLineup: boolean;
  onEditLineup: (isEditing: boolean) => void;
}

/** 整隊抽：先分好三張名單，每張抽一個字母。 */
export function TeamDraw({ round, isEditingLineup, onEditLineup }: TeamDrawProps) {
  const { game, rounds, isRefreshing, refreshRounds } = useGame();
  const [drawCard, drawState] = useDrawCardMutation();
  /** 重抽次數，讓每次重抽都換一組卡背。 */
  const [redraws, setRedraws] = useState(0);
  const [saveRoundDraft, saveState] = useSaveRoundDraftMutation();
  const { split, isSplitting, error: splitError } = useSplitTeams();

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
    isSplitting || isRefreshing || drawState.isLoading || saveState.isLoading;
  const error = drawState.error ?? saveState.error;

  function handleDraw(roster: DrawIndex, card: DrawIndex) {
    drawCard({
      gameId: game.id,
      roundId: round.id,
      draftTeam: roster + 1,
      cardNo: card + 1,
    });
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
    onEditLineup(false);
  }

  if (isEditingLineup) {
    return (
      <LineupEditor
        title="手動換人"
        slots={slots}
        isSaving={saveState.isLoading || isRefreshing}
        error={saveState.error}
        onSave={handleSaveLineup}
        onCancel={() => onEditLineup(false)}
      />
    );
  }

  return (
    <>
      {error && <ErrorPanel error={error} />}
      {splitError && <ErrorPanel error={{ message: splitError }} />}
      <p aria-live="polite" className="text-[15px] leading-6 font-bold">
        {(isSplitting && '重新分隊中…') ||
          (isComplete ? '三隊都抽完了，確認後開打' : '選一張名單，再翻一張卡')}
      </p>
      <DrawBoard
        designSeed={`${round.id}:${redraws}`}
        rosters={rosters}
        links={links}
        isBusy={isBusy}
        onDraw={handleDraw}
      />
      <DrawActions
        round={round}
        drawn={links.length}
        total={3}
        resetMessage="已抽到的 A/B/C 會全部清掉重抽，名單不變。"
        isBusy={isBusy}
        onReset={() => setRedraws((count) => count + 1)}
      >
        <Button variant="secondary" onClick={handleResplit} disabled={isBusy}>
          重新分隊
        </Button>
        <Button variant="secondary" onClick={() => onEditLineup(true)} disabled={isBusy}>
          手動換人
        </Button>
      </DrawActions>
      {uneven && (
        <p className="text-[13px]">
          女生人數是 {uneven.join('、')}，沒有平均，因為有綁定或手動換過人。
        </p>
      )}
      {hasGaps && (
        <p className="text-[13px]">
          有補位或有人剛加入的隊，總分會比較低；分隊時已用平均分補上計算。
        </p>
      )}
    </>
  );
}
