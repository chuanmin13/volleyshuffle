import { useState } from 'react';
import { runBalance } from '../../domain/balance/runBalance';
import { createBalanceInput, teamsToSlots, type NextRoundDraft } from '../../domain/nextRound';
import type { Gender } from '../../domain/types';
import { useSaveRoundDraftMutation, type Round } from './gamesApi';
import { toPlayedRounds } from './roundView';
import { useGame } from './useGame';

interface SplitOptions {
  draft: NextRoundDraft;
  genders: Map<string, Gender>;
  /** 用來計算積分的前幾輪。 */
  previous: Round[];
  /** 重新分隊時要避開的目前隊伍，內容為球員 ID。 */
  current?: (string | null)[][];
}

/** 計算分隊並存進資料庫。成功時回傳輪次，失敗時 error 有說明。 */
export function useSplitTeams() {
  const { game } = useGame();
  const [saveRoundDraft] = useSaveRoundDraftMutation();
  const [isSplitting, setIsSplitting] = useState(false);
  const [error, setError] = useState('');

  async function split({ draft, genders, previous, current }: SplitOptions) {
    setIsSplitting(true);
    setError('');
    try {
      const input = createBalanceInput(draft, genders, toPlayedRounds(previous), game.settings);
      const exclude = current?.map((team) =>
        team.map((playerId) => ({
          playerId,
          gender: null,
          points: 0,
          setsPlayed: 0,
          bindGroup: null,
        })),
      );
      const { result } = await runBalance({ input, exclude });
      if (!result.ok) {
        setError('這些綁定排不進三隊（每隊 6 人），請減少或拆開其中一組。');
        return null;
      }
      const saved = await saveRoundDraft({ gameId: game.id, slots: teamsToSlots(result.teams) });
      if (saved.error) {
        setError(saved.error.message ?? '分隊結果沒有存成功，請再試一次');
        return null;
      }
      return saved.data;
    } catch {
      setError('分隊計算失敗，請再試一次');
      return null;
    } finally {
      setIsSplitting(false);
    }
  }

  return { split, isSplitting, error };
}
