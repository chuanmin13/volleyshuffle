import { saveScore } from '../../domain/matchups';
import { DEFAULT_SETTINGS, type BalanceSettings } from '../../domain/nextRound';
import type { SlotInput } from '../../domain/roster';
import type { GameSetScore, Gender, RoundScores, SetNo, TeamLabel } from '../../domain/types';
import { api } from '../../shared/api';
import { toAppError } from '../../shared/lib/errors';
import { requireSupabase } from '../../shared/lib/supabase';

export interface Game {
  id: string;
  gameNo: number;
  playDate: string;
  /** 選填的文字，顯示在日期後面；沒有為空字串。 */
  title: string;
  status: 'setup' | 'active' | 'finished';
  settings: BalanceSettings;
  /** 最新一輪，還沒開打為 null。 */
  lastRound: { roundNo: number; status: RoundStatus } | null;
}

type RoundStatus = 'drawing' | 'playing' | 'done';

interface GameRow {
  id: string;
  game_no: number;
  play_date: string;
  title: string;
  status: Game['status'];
  settings: Partial<BalanceSettings>;
  rounds: { round_no: number; status: RoundStatus }[];
}

export interface RoundSlot extends SlotInput {
  /** 球員姓名，沒有球員時為「補位」。 */
  name: string;
  gender: Gender | null;
  /** 個人抽時抽到的卡片位置；還沒抽或整隊抽為 null。 */
  drawnCard: number | null;
}

export interface RoundTeam {
  draftTeam: number;
  label: TeamLabel | null;
  cardNo: number | null;
  slots: RoundSlot[];
}

export interface Round {
  id: string;
  roundNo: number;
  status: RoundStatus;
  /** 固定三隊，依 draftTeam 排列。 */
  teams: RoundTeam[];
  scores: RoundScores;
  /** 中途換人時，已打完的局保留當時的 18 個位置；沒有換過為 null。 */
  setSlots: (RoundSlot[] | null)[];
}

interface PlayerRow {
  player_id: string;
  display_name: string;
  gender: Gender;
}

interface RoundRow {
  id: string;
  round_no: number;
  status: RoundStatus;
  round_teams: {
    draft_team: number;
    label: TeamLabel | null;
    card_no: number | null;
    round_slots: {
      slot_no: number;
      bind_group: number | null;
      card_no: number | null;
      game_players: PlayerRow | null;
    }[];
  }[];
  sets: {
    set_no: SetNo;
    home_score: number | null;
    away_score: number | null;
    set_slots: { slot_no: number; draft_team: number; game_players: PlayerRow | null }[];
  }[];
}

function toGame(row: GameRow): Game {
  const last = row.rounds.toSorted((a, b) => b.round_no - a.round_no)[0];
  return {
    id: row.id,
    gameNo: row.game_no,
    playDate: row.play_date,
    title: row.title,
    status: row.status,
    settings: { ...DEFAULT_SETTINGS, ...row.settings },
    lastRound: last ? { roundNo: last.round_no, status: last.status } : null,
  };
}

function toRoundSlot(
  slot: { slot_no: number; game_players: PlayerRow | null },
  draftTeam: number,
  bindGroup: number | null,
  drawnCard: number | null = null,
): RoundSlot {
  return {
    slotNo: slot.slot_no,
    draftTeam,
    playerId: slot.game_players?.player_id ?? null,
    bindGroup,
    name: slot.game_players?.display_name ?? '補位',
    gender: slot.game_players?.gender ?? null,
    drawnCard,
  };
}

function toRound(row: RoundRow): Round {
  const scores: RoundScores = [null, null, null];
  const setSlots: Round['setSlots'] = [null, null, null];
  for (const { set_no, home_score, away_score, set_slots } of row.sets) {
    if (set_slots.length > 0) {
      setSlots[set_no - 1] = set_slots
        .toSorted((a, b) => a.slot_no - b.slot_no)
        .map((slot) => toRoundSlot(slot, slot.draft_team, null));
    }
    if (home_score !== null && away_score !== null) {
      scores[set_no - 1] = { home: home_score, away: away_score };
    }
  }
  return {
    id: row.id,
    roundNo: row.round_no,
    status: row.status,
    scores,
    setSlots,
    teams: row.round_teams
      .toSorted((a, b) => a.draft_team - b.draft_team)
      .map((team) => ({
        draftTeam: team.draft_team,
        label: team.label,
        cardNo: team.card_no,
        slots: team.round_slots
          .toSorted((a, b) => a.slot_no - b.slot_no)
          .map((slot) => toRoundSlot(slot, team.draft_team, slot.bind_group, slot.card_no)),
      })),
  };
}

/** 只送資料庫需要的欄位。 */
function toSlotInputs(slots: SlotInput[]): SlotInput[] {
  return slots.map(({ slotNo, draftTeam, playerId, bindGroup }) => ({
    slotNo,
    draftTeam,
    playerId,
    bindGroup,
  }));
}

const gamesApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** 由新到舊。 */
    getGames: build.query<Game[], string>({
      async queryFn(groupId) {
        const { data, error } = await requireSupabase()
          .from('games')
          .select('id, game_no, play_date, title, status, settings, rounds(round_no, status)')
          .eq('group_id', groupId)
          .order('game_no', { ascending: false })
          .overrideTypes<GameRow[], { merge: false }>();
        if (error) return { error: toAppError(error) };
        return { data: data.map(toGame) };
      },
      providesTags: ['Game'],
    }),
    createGame: build.mutation<number, { groupId: string; date: string; title: string }>({
      async queryFn({ groupId, date, title }) {
        const { data, error } = await requireSupabase().rpc('create_game', {
          p_group: groupId,
          p_date: date,
          p_title: title.trim(),
        });
        return error ? { error: toAppError(error) } : { data: data as number };
      },
      invalidatesTags: ['Game'],
    }),
    cancelGame: build.mutation<null, string>({
      async queryFn(gameId) {
        const { error } = await requireSupabase().rpc('cancel_game', { p_game: gameId });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Game'],
    }),
    /** 上一次活動的球員 ID，用來優先列出常來的人。 */
    getLastPlayerIds: build.query<string[], string>({
      async queryFn(groupId) {
        const { data, error } = await requireSupabase()
          .from('games')
          .select('game_players(player_id)')
          .eq('group_id', groupId)
          .neq('status', 'setup')
          .order('game_no', { ascending: false })
          .limit(1)
          .overrideTypes<{ game_players: { player_id: string }[] }[], { merge: false }>();
        if (error) return { error: toAppError(error) };
        return { data: data[0]?.game_players.map((player) => player.player_id) ?? [] };
      },
      providesTags: ['Game'],
    }),
    startFirstRound: build.mutation<null, { gameId: string; slots: SlotInput[] }>({
      async queryFn({ gameId, slots }) {
        const { error } = await requireSupabase().rpc('start_first_round', {
          p_game: gameId,
          p_slots: slots,
        });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Game', 'Round'],
    }),
    /** 一次活動的所有輪次，由第一輪開始。 */
    getRounds: build.query<Round[], string>({
      async queryFn(gameId) {
        const { data, error } = await requireSupabase()
          .from('rounds')
          .select(
            `id, round_no, status,
             round_teams(draft_team, label, card_no,
               round_slots(slot_no, bind_group, card_no, game_players(player_id, display_name, gender))),
             sets(set_no, home_score, away_score,
               set_slots(slot_no, draft_team, game_players(player_id, display_name, gender)))`,
          )
          .eq('game_id', gameId)
          .order('round_no')
          .overrideTypes<RoundRow[], { merge: false }>();
        return error ? { error: toAppError(error) } : { data: data.map(toRound) };
      },
      providesTags: ['Round'],
    }),
    /** 儲存分隊結果，回傳輪次。還沒抽卡時會覆蓋同一輪。 */
    saveRoundDraft: build.mutation<number, { gameId: string; slots: SlotInput[] }>({
      async queryFn({ gameId, slots }) {
        const { data, error } = await requireSupabase().rpc('save_round_draft', {
          p_game: gameId,
          p_slots: toSlotInputs(slots),
        });
        return error ? { error: toAppError(error) } : { data: data as number };
      },
      invalidatesTags: ['Game', 'Round'],
    }),
    drawCard: build.mutation<
      TeamLabel,
      { gameId: string; roundId: string; draftTeam: number; cardNo: number }
    >({
      async queryFn({ roundId, draftTeam, cardNo }) {
        const { data, error } = await requireSupabase().rpc('draw_card', {
          p_round: roundId,
          p_team: draftTeam,
          p_card: cardNo,
        });
        return error ? { error: toAppError(error) } : { data: data as TeamLabel };
      },
      async onQueryStarted({ gameId, roundId, draftTeam, cardNo }, { dispatch, queryFulfilled }) {
        try {
          const { data: label } = await queryFulfilled;
          dispatch(
            gamesApi.util.updateQueryData('getRounds', gameId, (rounds) => {
              const team = rounds
                .find((round) => round.id === roundId)
                ?.teams.find((item) => item.draftTeam === draftTeam);
              if (team) Object.assign(team, { label, cardNo });
            }),
          );
        } catch {
          // 錯誤由呼叫的畫面顯示
        }
      },
      invalidatesTags: ['Round'],
    }),
    /** 個人抽一張卡，同一綁定組一起抽。teams 是 18 個位置目前安排的隊伍。 */
    drawSlot: build.mutation<
      TeamLabel,
      { gameId: string; roundId: string; slotNo: number; cardNo: number; teams: number[] }
    >({
      async queryFn({ roundId, slotNo, cardNo, teams }) {
        const { data, error } = await requireSupabase().rpc('draw_slot', {
          p_round: roundId,
          p_slot: slotNo,
          p_card: cardNo,
          p_teams: teams,
        });
        return error ? { error: toAppError(error) } : { data: data as TeamLabel };
      },
      async onQueryStarted(
        { gameId, roundId, slotNo, cardNo, teams },
        { dispatch, queryFulfilled },
      ) {
        try {
          const { data: label } = await queryFulfilled;
          dispatch(
            gamesApi.util.updateQueryData('getRounds', gameId, (rounds) => {
              const round = rounds.find((item) => item.id === roundId);
              const slots = round?.teams.flatMap((team) => team.slots);
              const drawn = slots?.find((slot) => slot.slotNo === slotNo);
              if (!round || !slots || !drawn) return;
              const isDrawn = (slot: RoundSlot) =>
                slot === drawn ||
                (drawn.bindGroup !== null && slot.bindGroup === drawn.bindGroup);
              const next = slots
                .toSorted((a, b) => a.slotNo - b.slotNo)
                .map((slot) => ({
                  ...slot,
                  draftTeam: teams[slot.slotNo - 1],
                  drawnCard: isDrawn(slot) ? cardNo : slot.drawnCard,
                }));
              for (const team of round.teams) {
                team.slots = next.filter((slot) => slot.draftTeam === team.draftTeam);
                if (team.draftTeam === teams[slotNo - 1]) team.label = label;
              }
            }),
          );
        } catch {
          // 錯誤由呼叫的畫面顯示
        }
      },
      // 成功時已直接更新畫面，連續抽 18 次不必每次重讀；失敗才重新讀取。
      invalidatesTags: (_result, error) => (error ? ['Round'] : []),
    }),
    /** 清掉已抽到的字母，名單不變。確認隊伍後不能使用。 */
    resetDraw: build.mutation<null, string>({
      async queryFn(roundId) {
        const { error } = await requireSupabase().rpc('reset_draw', { p_round: roundId });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Round'],
    }),
    confirmDraw: build.mutation<null, { gameId: string; roundId: string }>({
      async queryFn({ roundId }) {
        const { error } = await requireSupabase().rpc('confirm_draw', { p_round: roundId });
        return error ? { error: toAppError(error) } : { data: null };
      },
      async onQueryStarted({ gameId, roundId }, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(
            gamesApi.util.updateQueryData('getRounds', gameId, (rounds) => {
              const round = rounds.find((item) => item.id === roundId);
              if (round) round.status = 'playing';
            }),
          );
        } catch {
          // 錯誤由呼叫的畫面顯示
        }
      },
      invalidatesTags: ['Game', 'Round'],
    }),
    /** 對戰中調整名單。isWholeRound 為 false 時，已打完的局不受影響。 */
    saveRoundLineup: build.mutation<
      null,
      { roundId: string; slots: SlotInput[]; isWholeRound: boolean }
    >({
      async queryFn({ roundId, slots, isWholeRound }) {
        const { error } = await requireSupabase().rpc('save_round_lineup', {
          p_round: roundId,
          p_slots: toSlotInputs(slots),
          p_whole_round: isWholeRound,
        });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Game', 'Round'],
    }),
    finishGame: build.mutation<null, string>({
      async queryFn(gameId) {
        const { error } = await requireSupabase().rpc('finish_game', { p_game: gameId });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Game', 'Round'],
    }),
    reopenGame: build.mutation<null, string>({
      async queryFn(gameId) {
        const { error } = await requireSupabase().rpc('reopen_game', { p_game: gameId });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Game'],
    }),
    /** 只能刪除已結束的活動，無法復原。 */
    deleteGame: build.mutation<null, string>({
      async queryFn(gameId) {
        const { error } = await requireSupabase().rpc('delete_game', { p_game: gameId });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Game'],
    }),
    saveSetScore: build.mutation<
      null,
      {
        gameId: string;
        roundId: string;
        setNo: SetNo;
        score: GameSetScore;
        confirmReset: boolean;
      }
    >({
      async queryFn({ roundId, setNo, score, confirmReset }) {
        const { error } = await requireSupabase().rpc('save_set_score', {
          p_round: roundId,
          p_set: setNo,
          p_home: score.home,
          p_away: score.away,
          p_confirm_reset: confirmReset,
        });
        return error ? { error: toAppError(error) } : { data: null };
      },
      async onQueryStarted({ gameId, roundId, setNo, score }, { dispatch, queryFulfilled }) {
        // 存檔成功後先更新畫面，再由重新讀取確認。
        try {
          await queryFulfilled;
          dispatch(
            gamesApi.util.updateQueryData('getRounds', gameId, (rounds) => {
              const round = rounds.find((item) => item.id === roundId);
              if (!round) return;
              const result = saveScore(round.scores, setNo, score, true);
              if (!result.ok) return;
              round.scores = result.scores;
              // 被清空的局會改用目前的名單。
              round.setSlots = round.setSlots.map((slots, i) => (result.scores[i] ? slots : null));
            }),
          );
        } catch {
          // 錯誤由呼叫的畫面顯示
        }
      },
      // 三局打完會改變這一輪的狀態，活動列表也要更新。
      invalidatesTags: ['Game', 'Round'],
    }),
  }),
});

export const {
  useGetGamesQuery,
  useCreateGameMutation,
  useCancelGameMutation,
  useGetLastPlayerIdsQuery,
  useStartFirstRoundMutation,
  useGetRoundsQuery,
  useSaveRoundDraftMutation,
  useDrawCardMutation,
  useDrawSlotMutation,
  useResetDrawMutation,
  useConfirmDrawMutation,
  useSaveRoundLineupMutation,
  useFinishGameMutation,
  useReopenGameMutation,
  useDeleteGameMutation,
  useSaveSetScoreMutation,
} = gamesApi;
