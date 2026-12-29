import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useAppSelector } from '../../app/store';
import { hasLoginError, requireSupabase, supabase } from '../../shared/lib/supabase';
import { Button } from '../../shared/ui/Button';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { PageHeader } from '../../shared/ui/PageHeader';

export function LoginPage() {
  const status = useAppSelector((state) => state.auth.status);
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/groups';
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [error, setError] = useState(
    hasLoginError ? 'Google 登入沒有完成，請再試一次' : '',
  );

  if (status === 'loading') return <LoadingPage />;
  if (status === 'signedIn') return <Navigate to={from} replace />;

  async function handleLogin() {
    setIsRedirecting(true);
    setError('');
    const { error: loginError } = await requireSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + from },
    });
    if (loginError) {
      setError('無法開啟 Google 登入，請再試一次');
      setIsRedirecting(false);
    }
  }

  return (
    <div className="flex min-h-svh flex-col">
      <PageHeader eyebrow="排球三隊分隊、抽籤、計分" title="VolleyShuffle" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 px-4 py-6">
        <p>主揪登入後，可以建立自己的 play 場並管理每次活動。</p>
        {supabase ? (
          <Button onClick={handleLogin} disabled={isRedirecting}>
            {isRedirecting ? '前往 Google…' : '使用 Google 登入'}
          </Button>
        ) : (
          <p role="alert" className="bg-panel p-4 font-bold">
            尚未設定 Supabase。請依 .env.example 建立 .env.local，再重新啟動。
          </p>
        )}
        {error && (
          <p role="alert" className="font-bold text-team-a">
            {error}
          </p>
        )}
      </main>
      <footer className="py-6 text-center text-[13px] text-gray-400">© CM</footer>
    </div>
  );
}
