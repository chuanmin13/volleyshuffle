import { useState } from 'react';
import { Button } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { useCreateInviteMutation } from './membersApi';

/** 產生邀請連結，讓主揪傳給副主揪。 */
export function InviteEditor({ groupId }: { groupId: string }) {
  const [createInvite, { data: token, isLoading, error }] = useCreateInviteMutation();
  const [notice, setNotice] = useState('');
  const link = token && `${window.location.origin}/invite/${token}`;

  async function handleCreate() {
    setNotice('');
    await createInvite(groupId);
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('已複製，可以傳給副主揪');
    } catch {
      setNotice('這個瀏覽器不能直接複製，請長按上方連結複製');
    }
  }

  return (
    <section className="flex flex-col gap-3 bg-panel p-4">
      <h2 className="text-lg font-black">邀請副主揪</h2>
      <p className="text-[15px]">
        把連結傳給對方，對方用 Google 登入後就能加入。連結 7 天內有效，只能給一個人使用。
      </p>
      {error && <ErrorPanel error={error} />}
      {link ? (
        <>
          <p className="border border-line/40 p-3 text-sm break-all select-all">{link}</p>
          <Button onClick={() => handleCopy(link)}>複製連結</Button>
          <Button variant="secondary" onClick={handleCreate} disabled={isLoading}>
            {isLoading ? '產生中…' : '重新產生，讓舊連結失效'}
          </Button>
          <p aria-live="polite" className="text-sm font-bold">
            {notice}
          </p>
        </>
      ) : (
        <Button onClick={handleCreate} disabled={isLoading}>
          {isLoading ? '產生中…' : '產生邀請連結'}
        </Button>
      )}
    </section>
  );
}
