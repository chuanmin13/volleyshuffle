import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { validateGroup, type GroupErrors, type GroupInput } from '../../domain/group';
import { Button } from '../../shared/ui/Button';
import { PageHeader } from '../../shared/ui/PageHeader';
import { TextField } from '../../shared/ui/TextField';
import { useCreateGroupMutation } from './groupsApi';

export function NewGroupPage() {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<GroupInput>({ name: '', slug: '' });
  const [errors, setErrors] = useState<GroupErrors>({});
  const [createGroup, { isLoading, error }] = useCreateGroupMutation();

  function handleChange(field: keyof GroupInput, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    const found = validateGroup(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const result = await createGroup(draft);
    if (!result.error) navigate(`/g/${draft.slug}`, { replace: true });
  }

  return (
    <>
      <PageHeader eyebrow="我的場" title="建立場" />
      <main className="mx-auto max-w-md px-4 py-6">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <TextField
            label="場名"
            hint="例如：週五排球"
            autoComplete="off"
            value={draft.name}
            error={errors.name}
            onChange={(event) => handleChange('name', event.target.value)}
          />
          <TextField
            label="網址 ID"
            hint={`${window.location.host}/g/${draft.slug || 'friday-play'}`}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={draft.slug}
            error={errors.slug}
            onChange={(event) => handleChange('slug', event.target.value.toLowerCase())}
          />
          {error && 'message' in error && (
            <p role="alert" className="font-bold text-team-a">
              {error.message}
            </p>
          )}
          <Button type="submit" disabled={isLoading}>
            {isLoading ? '建立中…' : '建立場'}
          </Button>
          <Link to="/groups" className="py-3 text-center font-bold underline underline-offset-4">
            取消
          </Link>
        </form>
      </main>
    </>
  );
}
