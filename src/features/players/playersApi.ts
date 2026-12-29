import type { Gender } from '../../domain/types';
import { api } from '../../shared/api';
import { toAppError } from '../../shared/lib/errors';
import { requireSupabase } from '../../shared/lib/supabase';

export interface Player {
  id: string;
  name: string;
  gender: Gender;
}

export type PlayerInput = Pick<Player, 'name' | 'gender'>;

const COLUMNS = 'id, name, gender';
const UNIQUE_VIOLATION = '23505';

function toPlayerError(error: { code: string; message: string }) {
  return toAppError(
    error.code === UNIQUE_VIOLATION ? { message: 'PLAYER_EXISTS' } : error,
  );
}

const playersApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** 這個場的球員名冊，依姓名排列。 */
    getPlayers: build.query<Player[], string>({
      async queryFn(groupId) {
        const { data, error } = await requireSupabase()
          .from('players')
          .select(COLUMNS)
          .eq('group_id', groupId)
          .order('name')
          .overrideTypes<Player[], { merge: false }>();
        return error ? { error: toAppError(error) } : { data };
      },
      providesTags: ['Player'],
    }),
    addPlayer: build.mutation<Player, PlayerInput & { groupId: string }>({
      async queryFn({ groupId, name, gender }) {
        const { data, error } = await requireSupabase()
          .from('players')
          .insert({ group_id: groupId, name: name.trim(), gender })
          .select(COLUMNS)
          .single()
          .overrideTypes<Player, { merge: false }>();
        return error ? { error: toPlayerError(error) } : { data };
      },
      async onQueryStarted({ groupId }, { dispatch, queryFulfilled }) {
        // 立刻放進列表，新球員才能馬上排進隊伍。
        try {
          const { data } = await queryFulfilled;
          dispatch(
            playersApi.util.updateQueryData('getPlayers', groupId, (players) => {
              players.push(data);
            }),
          );
        } catch {
          // 錯誤由呼叫的畫面顯示
        }
      },
      invalidatesTags: (_result, error) => (error ? [] : ['Player']),
    }),
    updatePlayer: build.mutation<null, Player>({
      async queryFn({ id, name, gender }) {
        const { error } = await requireSupabase()
          .from('players')
          .update({ name: name.trim(), gender })
          .eq('id', id);
        return error ? { error: toPlayerError(error) } : { data: null };
      },
      // 活動裡的姓名和性別會一起更新
      invalidatesTags: ['Player', 'Round'],
    }),
  }),
});

export const { useGetPlayersQuery, useAddPlayerMutation, useUpdatePlayerMutation } =
  playersApi;
