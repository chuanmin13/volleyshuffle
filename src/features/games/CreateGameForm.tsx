import { useState, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router';
import { getGameName, validateGameTitle } from '../../domain/gameName';
import { Button } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { TextField } from '../../shared/ui/TextField';
import { useCreateGameMutation } from './gamesApi';

interface CreateGameFormProps {
  group: { id: string; slug: string };
  /** 日曆上選的日期。 */
  date: string;
}

export function CreateGameForm({ group, date }: CreateGameFormProps) {
  const navigate = useNavigate();
  const [createGame, { isLoading, error }] = useCreateGameMutation();
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState('');

  async function handleCreate(event: SubmitEvent) {
    event.preventDefault();
    const invalid = validateGameTitle(title);
    if (invalid) {
      setTitleError(invalid);
      return;
    }
    const result = await createGame({ groupId: group.id, date, title });
    if (result.data) navigate(`/g/${group.slug}/${result.data}/setup`);
  }

  return (
    <form onSubmit={handleCreate} noValidate className="flex flex-col gap-3 bg-panel p-4">
      <TextField
        label="活動文字（選填）"
        autoComplete="off"
        placeholder="例如：新年場"
        value={title}
        hint={`活動名稱：${getGameName({ playDate: date, title: title.trim() })}`}
        error={titleError}
        onChange={(event) => {
          setTitle(event.target.value);
          setTitleError('');
        }}
      />
      {error && <ErrorPanel error={error} />}
      <Button type="submit" disabled={isLoading}>
        {isLoading ? '建立中…' : '開新活動'}
      </Button>
    </form>
  );
}
