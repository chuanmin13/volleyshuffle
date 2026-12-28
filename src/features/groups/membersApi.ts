import { api } from '../../shared/api';
import { toAppError } from '../../shared/lib/errors';
import { requireSupabase } from '../../shared/lib/supabase';

export interface Member {
  userId: string;
  role: 'owner' | 'editor';
  name: string;
  /** 只有擁有者看得到。 */
  email: string | null;
}

export interface Invite {
  groupName: string;
  slug: string;
  isMember: boolean;
}

interface MemberRow {
  user_id: string;
  role: Member['role'];
  name: string;
  email: string | null;
}

interface InviteRow {
  group_name: string;
  slug: string;
  is_member: boolean;
}

const membersApi = api.injectEndpoints({
  endpoints: (build) => ({
    /** 擁有者排在最前面。 */
    getMembers: build.query<Member[], string>({
      async queryFn(groupId) {
        const { data, error } = await requireSupabase().rpc('list_members', {
          p_group: groupId,
        });
        if (error) return { error: toAppError(error) };
        return {
          data: (data as MemberRow[]).map(({ user_id, ...member }) => ({
            userId: user_id,
            ...member,
          })),
        };
      },
      providesTags: ['Member'],
    }),
    /** 回傳邀請碼。之前的邀請連結會失效。 */
    createInvite: build.mutation<string, string>({
      async queryFn(groupId) {
        const { data, error } = await requireSupabase().rpc('create_invite', {
          p_group: groupId,
        });
        return error ? { error: toAppError(error) } : { data: data as string };
      },
    }),
    /** 連結過期或已使用時為 null。 */
    getInvite: build.query<Invite | null, string>({
      async queryFn(token) {
        const { data, error } = await requireSupabase().rpc('get_invite', {
          p_token: token,
        });
        if (error) return { error: toAppError(error) };
        const row = (data as InviteRow[])[0];
        return {
          data: row
            ? { groupName: row.group_name, slug: row.slug, isMember: row.is_member }
            : null,
        };
      },
    }),
    /** 回傳場的網址 ID。 */
    acceptInvite: build.mutation<string, string>({
      async queryFn(token) {
        const { data, error } = await requireSupabase().rpc('accept_invite', {
          p_token: token,
        });
        return error ? { error: toAppError(error) } : { data: data as string };
      },
      invalidatesTags: ['Group', 'Member'],
    }),
    /** 擁有者移除副主揪，或副主揪自己離開。 */
    removeEditor: build.mutation<null, { groupId: string; userId: string }>({
      async queryFn({ groupId, userId }) {
        const { error } = await requireSupabase().rpc('remove_editor', {
          p_group: groupId,
          p_user: userId,
        });
        return error ? { error: toAppError(error) } : { data: null };
      },
      invalidatesTags: ['Group', 'Member'],
    }),
  }),
});

export const {
  useGetMembersQuery,
  useCreateInviteMutation,
  useGetInviteQuery,
  useAcceptInviteMutation,
  useRemoveEditorMutation,
} = membersApi;
