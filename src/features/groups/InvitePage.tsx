import { useNavigate, useParams } from 'react-router';
import { useAppSelector } from '../../app/store';
import { Button, ButtonLink } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useAcceptInviteMutation, useGetInviteQuery } from './membersApi';

/** 副主揪從邀請連結進來的頁面。 */
export function InvitePage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const userName = useAppSelector((state) => state.auth.user?.name);
  const {
    data: invite,
    error,
    isLoading,
    isFetching,
    refetch,
  } = useGetInviteQuery(token, { refetchOnMountOrArgChange: true });
  const [acceptInvite, acceptance] = useAcceptInviteMutation();

  async function handleAccept() {
    const result = await acceptInvite(token);
    if (result.data) navigate(`/g/${result.data}`, { replace: true });
  }

  if (isLoading) return <LoadingPage />;

  return (
    <>
      <PageHeader eyebrow="VolleyShuffle" title="副主揪邀請" />
      <main className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
        {error && <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />}
        {invite === null && (
          <>
            <p className="font-bold">這個邀請連結已經過期、使用過，或被新的連結取代。</p>
            <p>請主揪重新產生一個連結給你。</p>
            <ButtonLink to="/groups" variant="secondary">
              我的場
            </ButtonLink>
          </>
        )}
        {invite?.isMember && (
          <>
            <p className="font-bold">你已經可以管理「{invite.groupName}」。</p>
            <ButtonLink to={`/g/${invite.slug}`}>前往 {invite.groupName}</ButtonLink>
          </>
        )}
        {invite && !invite.isMember && (
          <>
            <p className="text-lg font-black">邀請你一起管理「{invite.groupName}」</p>
            <p>加入後可以開活動、調整名單、分隊、抽籤和記分。</p>
            {userName && <p className="text-[15px]">目前登入：{userName}</p>}
            {acceptance.error && <ErrorPanel error={acceptance.error} />}
            <Button onClick={handleAccept} disabled={acceptance.isLoading}>
              {acceptance.isLoading ? '加入中…' : '接受邀請'}
            </Button>
          </>
        )}
      </main>
    </>
  );
}
