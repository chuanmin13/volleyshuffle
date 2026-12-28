import { Navigate, Outlet, useLocation } from 'react-router';
import { useAppSelector } from '../../app/store';
import { LoadingPage } from '../../shared/ui/LoadingPage';

/** 需要登入的頁面。未登入時前往登入頁，並記住原本要去的位置。 */
export function RequireAuth() {
  const status = useAppSelector((state) => state.auth.status);
  const location = useLocation();
  if (status === 'loading') return <LoadingPage />;
  if (status === 'signedOut') {
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}
