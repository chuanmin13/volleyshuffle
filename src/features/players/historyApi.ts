import { getPlayerHistory, type PlayerHistory } from '../../domain/playerHistory';
import { api } from '../../shared/api';
import { toAppError } from '../../shared/lib/errors';
import { requireSupabase } from '../../shared/lib/supabase';

interface GamePlayerRow {
  id: string;
  games: { game_no: number; play_date: string; title: string; status: string };
}

interface PointsRow {
  game_player_id: string;
  round_no: number;
  points: number;
  sets_played: number;
}

const historyApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** 一位球員歷次活動的積分。 */
    getPlayerHistory: build.query<PlayerHistory, string>({
      async queryFn(playerId) {
        const client = requireSupabase();
        const joined = await client
          .from('game_players')
          .select('id, games(game_no, play_date, title, status)')
          .eq('player_id', playerId)
          .overrideTypes<GamePlayerRow[], { merge: false }>();
        if (joined.error) return { error: toAppError(joined.error) };
        const points = await client
          .from('game_player_points')
          .select('game_player_id, round_no, points, sets_played')
          .in(
            'game_player_id',
            joined.data.map((row) => row.id),
          )
          .overrideTypes<PointsRow[], { merge: false }>();
        if (points.error) return { error: toAppError(points.error) };
        return {
          data: getPlayerHistory(
            joined.data.map(({ id, games }) => ({
              gameNo: games.game_no,
              playDate: games.play_date,
              title: games.title,
              isFinished: games.status === 'finished',
              rounds: points.data
                .filter((row) => row.game_player_id === id)
                .map((row) => ({
                  roundNo: row.round_no,
                  points: row.points,
                  setsPlayed: row.sets_played,
                })),
            })),
          ),
        };
      },
      // 比分和活動改變時都要重新計算
      providesTags: ['Player', 'Game', 'Round'],
    }),
  }),
});

export const { useGetPlayerHistoryQuery } = historyApi;
