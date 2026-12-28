import { Link } from 'react-router';
import { PageHeader } from './PageHeader';

export function NotFoundPage() {
  return (
    <>
      <PageHeader eyebrow="404" title="找不到頁面" />
      <main className="px-4 py-6 text-center">
        <p>網址可能打錯了，或是你沒有這個場的權限。</p>
        <Link to="/" className="mt-3 inline-block py-3 font-bold underline underline-offset-4">
          回首頁
        </Link>
      </main>
    </>
  );
}
