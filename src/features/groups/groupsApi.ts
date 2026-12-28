import type { GroupInput } from '../../domain/group';
import { api } from '../../shared/api';
import { toAppError } from '../../shared/lib/errors';
import { requireSupabase } from '../../shared/lib/supabase';

export interface Group {
  id: string;
  name: string;
  slug: string;
  /** 主揪才能管理副主揪和刪除活動。 */
  isOwner: boolean;
}

interface GroupRow {
  id: string;
  name: string;
  slug: string;
  group_members: { user_id: string; role: 'owner' | 'editor' }[];
}

const groupsApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** RLS 只會回傳自己管理的場。 */
    getMyGroups: build.query<Group[], void>({
      async queryFn() {
        const client = requireSupabase();
        const { data: auth } = await client.auth.getSession();
        const myId = auth.session?.user.id;
        const { data, error } = await client
          .from('groups')
          .select('id, name, slug, group_members(user_id, role)')
          .order('created_at')
          .overrideTypes<GroupRow[], { merge: false }>();
        if (error) return { error: toAppError(error) };
        return {
          data: data.map(({ group_members, ...group }) => ({
            ...group,
            isOwner: group_members.some(
              (member) => member.user_id === myId && member.role === 'owner',
            ),
          })),
        };
      },
      providesTags: ['Group'],
    }),
    createGroup: build.mutation<null, GroupInput>({
      async queryFn({ name, slug }) {
        const { error } = await requireSupabase().rpc('create_group', {
          p_name: name,
          p_slug: slug,
        });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Group'],
    }),
  }),
});

export const { useGetMyGroupsQuery, useCreateGroupMutation } = groupsApi;
