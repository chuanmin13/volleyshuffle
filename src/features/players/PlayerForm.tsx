import { useId, useState, type SubmitEvent } from 'react';
import { validatePlayerName } from '../../domain/player';
import type { Gender } from '../../domain/types';
import { Button } from '../../shared/ui/Button';
import { GenderDot } from '../../shared/ui/GenderDot';
import { TextField } from '../../shared/ui/TextField';
import type { PlayerInput } from './playersApi';

const GENDERS: { value: Gender; label: string }[] = [
  { value: 'M', label: '男' },
  { value: 'F', label: '女' },
];

interface PlayerFormProps {
  initial?: PlayerInput;
  submitLabel: string;
  /** 儲存成功回傳空字串，失敗回傳要顯示的說明。 */
  onSubmit: (input: PlayerInput) => Promise<string>;
  onCancel?: () => void;
}

export function PlayerForm({ initial, submitLabel, onSubmit, onCancel }: PlayerFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [gender, setGender] = useState<Gender>(initial?.gender ?? 'M');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const radioName = useId();

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    const invalid = validatePlayerName(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    setIsSaving(true);
    const failed = await onSubmit({ name: name.trim(), gender });
    setIsSaving(false);
    setError(failed);
    if (!failed && !initial) setName('');
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
      <TextField
        label="姓名"
        autoComplete="off"
        value={name}
        error={error}
        onChange={(event) => {
          setName(event.target.value);
          setError('');
        }}
      />
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-1 font-bold">性別</legend>
        {GENDERS.map(({ value, label }) => (
          <label
            key={value}
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 border border-line/40 text-line/80 has-checked:border-2 has-checked:border-line has-checked:bg-line/15 has-checked:font-bold has-checked:text-line has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-line"
          >
            <input
              type="radio"
              name={radioName}
              className="sr-only"
              checked={gender === value}
              onChange={() => setGender(value)}
            />
            <GenderDot gender={value} />
            <span aria-hidden="true">{label}</span>
            {gender === value && <span aria-hidden="true">✓</span>}
          </label>
        ))}
      </fieldset>
      <div className="flex gap-3">
        {onCancel && (
          <Button variant="secondary" className="flex-1" onClick={onCancel}>
            取消
          </Button>
        )}
        <Button type="submit" className="flex-1" disabled={isSaving}>
          {isSaving ? '儲存中…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
