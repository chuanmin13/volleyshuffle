import { useState } from 'react';
import { Link } from 'react-router';
import { useAppSelector } from '../../app/store';
import { requireSupabase } from '../../shared/lib/supabase';
import { ButtonLink } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useGetMyGroupsQuery } from './groupsApi';

export function GroupsPage() {
  const userName = useAppSelector((state) => state.auth.user?.name);
  const { data: groups, error, isLoading, isFetching, refetch } = useGetMyGroupsQuery();
  const [logoutError, setLogoutError] = useState('');

  async function handleLogout() {
    // 只登出這個裝置，不影響同一帳號的其他手機。
    const { error: failed } = await requireSupabase().auth.signOut({ scope: 'local' });
    setLogoutError(failed ? '登出失敗，請再試一次' : '');
  }

  return (
    <>
      <PageHeader eyebrow={userName ? `${userName}，你好` : '你好'} title="我的場" />
      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-6">
        {isLoading && <p role="status">載入中…</p>}
        {error && <ErrorPanel error={error} onRetry={refetch} isRetrying={isFetching} />}
        {groups?.length === 0 && <p>還沒有場。先建立一個，之後每次活動都從這裡開始。</p>}
        {groups && groups.length > 0 && (
          <ul className="flex flex-col gap-3">
            {groups.map((group) => (
              <li key={group.id}>
                <Link
                  to={`/g/${group.slug}`}
                  className="flex items-center justify-between gap-3 bg-panel p-4"
                >
                  <span>
                    <span className="block text-lg font-black">{group.name}</span>
                    {!group.isOwner && <span className="block text-sm">副主揪</span>}
                    <span className="block text-sm break-all">/g/{group.slug}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className="border-y-8 border-l-10 border-y-transparent border-l-line"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {groups && (
          <ButtonLink to="/groups/new" variant={groups.length ? 'secondary' : 'primary'}>
            建立場
          </ButtonLink>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="min-h-11 self-center px-4 font-bold underline underline-offset-4"
        >
          登出
        </button>
        {logoutError && (
          <p role="alert" className="font-bold text-team-a">
            {logoutError}
          </p>
        )}
      </main>
    </>
  );
}
