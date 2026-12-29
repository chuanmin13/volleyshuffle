import { useState } from 'react';
import { PlayerForm } from './PlayerForm';
import type { PlayerInput } from './playersApi';

interface AddPlayerPanelProps {
  /** 名冊還是空的時候直接展開。 */
  isDefaultOpen: boolean;
  submitLabel: string;
  onSubmit: (input: PlayerInput) => Promise<string>;
}

/** 收合的新增球員表單。新增後保持展開，方便連續輸入。 */
export function AddPlayerPanel({
  isDefaultOpen,
  submitLabel,
  onSubmit,
}: AddPlayerPanelProps) {
  const [isOpen, setIsOpen] = useState(isDefaultOpen);
  return (
    <details
      className="bg-panel px-4"
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="min-h-13 cursor-pointer py-3 font-bold">新增球員</summary>
      <div className="max-w-md pb-4">
        <PlayerForm submitLabel={submitLabel} onSubmit={onSubmit} />
      </div>
    </details>
  );
}
