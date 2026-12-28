import { Outlet, useParams } from 'react-router';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { NotFoundPage } from '../../shared/ui/NotFoundPage';
import { useGetMyGroupsQuery } from './groupsApi';

/** 依網址找到場，再交給底下的頁面使用。 */
export function GroupLayout() {
  const { slug } = useParams();
  const { data: groups, error, isFetching, refetch } = useGetMyGroupsQuery();
  const group = groups?.find((item) => item.slug === slug);

  if (group) return <Outlet context={group} />;
  if (isFetching) return <LoadingPage />;
  if (error) {
    return (
      <main className="mx-auto max-w-md p-4">
        <ErrorPanel error={error} onRetry={refetch} />
      </main>
    );
  }
  return <NotFoundPage />;
}
