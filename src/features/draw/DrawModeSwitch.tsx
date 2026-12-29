import type { DrawMode } from './useDrawMode';

const MODES: { id: DrawMode; label: string }[] = [
  { id: 'team', label: '整隊抽' },
  { id: 'player', label: '個人抽' },
];

interface DrawModeSwitchProps {
  mode: DrawMode;
  /** 已經開始抽，按「重抽」清掉後才能換。 */
  isLocked: boolean;
  onChange: (mode: DrawMode) => void;
}

export function DrawModeSwitch({ mode, isLocked, onChange }: DrawModeSwitchProps) {
  return (
    <div
      role="group"
      aria-label="抽籤方式"
      className="grid w-full grid-cols-2 gap-2 sm:mx-auto sm:max-w-md"
    >
      {MODES.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === mode}
          disabled={isLocked && id !== mode}
          onClick={() => onChange(id)}
          className="min-h-11 border border-line/40 text-sm font-bold disabled:opacity-40 aria-pressed:border-2 aria-pressed:border-line aria-pressed:bg-line/15"
        >
          {label}
          {id === mode && <span aria-hidden="true"> ✓</span>}
        </button>
      ))}
    </div>
  );
}
