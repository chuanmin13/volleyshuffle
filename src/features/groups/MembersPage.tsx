import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAppSelector } from '../../app/store';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { PageHeader } from '../../shared/ui/PageHeader';
import { InviteEditor } from './InviteEditor';
import { useGetMembersQuery, useRemoveEditorMutation, type Member } from './membersApi';
import { useGroup } from './useGroup';

const ROLE_LABELS: Record<Member['role'], string> = { owner: '主揪', editor: '副主揪' };

export function MembersPage() {
  const group = useGroup();
  const navigate = useNavigate();
  const myId = useAppSelector((state) => state.auth.user?.id);
  const {
    data: members,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetMembersQuery(group.id);
  const [removeEditor, removal] = useRemoveEditorMutation();
  const [target, setTarget] = useState<Member | null>(null);
  const isLeaving = target?.userId === myId;

  async function handleRemove(member: Member) {
    const result = await removeEditor({ groupId: group.id, userId: member.userId });
    if (result.error) return;
    if (member.userId === myId) navigate('/groups', { replace: true });
    else setTarget(null);
  }

  return (
    <>
      <PageHeader back={{ to: `/g/${group.slug}`, label: group.name }} title="管理成員" />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
        <p className="text-[15px]">
          副主揪可以開活動、調整名單、分隊、抽籤和記分。只有主揪能邀請或移除副主揪，以及刪除活動。
        </p>
        {isLoading && <p role="status">載入中…</p>}
        {error && <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />}
        <ul className="flex flex-col gap-2">
          {members?.map((member) => {
            const isMe = member.userId === myId;
            return (
              <li
                key={member.userId}
                className="flex min-h-15 items-center gap-3 bg-panel px-4 py-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-bold break-all">
                    {member.name}
                    {isMe && '（你）'}
                  </span>
                  {member.email && (
                    <span className="block text-[13px] break-all">{member.email}</span>
                  )}
                </span>
                <span className="shrink-0 text-[13px]">{ROLE_LABELS[member.role]}</span>
                {member.role === 'editor' && (group.isOwner || isMe) && (
                  <button
                    type="button"
                    className="-mr-3 min-h-11 shrink-0 px-3 text-sm font-bold text-pink"
                    aria-label={isMe ? '離開這個場' : `移除 ${member.name}`}
                    onClick={() => {
                      removal.reset();
                      setTarget(member);
                    }}
                  >
                    {isMe ? '離開' : '移除'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {group.isOwner && <InviteEditor groupId={group.id} />}
      </main>
      {target && (
        <ConfirmDialog
          title={isLeaving ? '確定要離開這個場？' : `確定要移除 ${target.name}？`}
          confirmLabel={isLeaving ? '確定離開' : '確定移除'}
          isPending={removal.isLoading}
          onCancel={() => setTarget(null)}
          onConfirm={() => handleRemove(target)}
        >
          <p>
            {isLeaving ? '離開後' : '移除後，對方'}
            不能再查看或管理「{group.name}」。之後可以重新邀請，活動紀錄不受影響。
          </p>
          {removal.error && <ErrorPanel error={removal.error} />}
        </ConfirmDialog>
      )}
    </>
  );
}
