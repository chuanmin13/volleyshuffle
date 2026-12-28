import { useState, type SubmitEvent } from 'react';
import type { GameSetScore, Matchup, SetNo, TeamLabel } from '../../domain/types';
import { isValidScore } from '../../domain/matchups';
import { TEAM_BACKGROUND, type TeamNames } from '../../shared/teamStyles';
import { Button } from '../../shared/ui/Button';
import { ConfirmPanel } from '../../shared/ui/ConfirmPanel';

export type SaveOutcome =
  | { status: 'saved' }
  /** 第一局勝隊會改變，需要使用者確認。 */
  | { status: 'needsConfirm' }
  | { status: 'failed'; message: string };

interface SetCardProps {
  setNo: SetNo;
  matchup: Matchup;
  score: GameSetScore | null;
  teams: TeamNames;
  /** 要先完成的前面局次，沒有則為 null。 */
  blockingSet: SetNo | null;
  /** 活動已結束，只能查看。 */
  isReadOnly?: boolean;
  onSave: (score: GameSetScore, confirmReset: boolean) => Promise<SaveOutcome>;
}

type Side = keyof GameSetScore;
const SIDES: Side[] = ['home', 'away'];

export function SetCard({ setNo, matchup, score, blockingSet, teams, isReadOnly = false, onSave }: SetCardProps) {
  const [draft, setDraft] = useState({ home: '', away: '' });
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  /** 等待確認清空後兩局的比分。 */
  const [pending, setPending] = useState<GameSetScore | null>(null);
  const showInputs = !isReadOnly && (!score || isEditing);
  /** 還沒輪到這一局。已經有比分的局仍可更正。 */
  const isWaiting = !score && blockingSet !== null;
  const errorId = `set-${setNo}-error`;

  function handleEdit() {
    if (score) setDraft({ home: String(score.home), away: String(score.away) });
    setIsEditing(true);
  }

  function handleCancelEdit() {
    setIsEditing(false);
    setPending(null);
    setError('');
  }

  async function save(next: GameSetScore, confirmReset: boolean) {
    setIsSaving(true);
    setError('');
    const outcome = await onSave(next, confirmReset);
    setIsSaving(false);
    setPending(outcome.status === 'needsConfirm' ? next : null);
    if (outcome.status === 'saved') setIsEditing(false);
    if (outcome.status === 'failed') setError(`尚未儲存。${outcome.message}`);
  }

  function handleSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (!draft.home || !draft.away) {
      setError('請填入兩隊得分');
      return;
    }
    const next = { home: Number(draft.home), away: Number(draft.away) };
    if (!isValidScore(next)) {
      setError('比分不能相同');
      return;
    }
    save(next, false);
  }

  const winner = score && (score.home > score.away ? matchup.home : matchup.away);

  return (
    <form onSubmit={handleSubmit} aria-label={`第 ${setNo} 局`} noValidate>
      <div className="flex min-h-11 items-center justify-between bg-line px-4 text-[15px] font-bold text-ink">
        <span>第 {setNo} 局</span>
        {showInputs ? (
          <span>{isWaiting ? '還沒開打' : '輸入比分'}</span>
        ) : (
          <span className="flex items-center gap-2">
            {winner ? `${winner} 隊勝` : '沒有比分'}
            {!isReadOnly && (
              <button
                type="button"
                onClick={handleEdit}
                aria-label={`更正第 ${setNo} 局比分`}
                className="min-h-11 px-2 underline underline-offset-4 focus-visible:outline-ink"
              >
                更正
              </button>
            )}
          </span>
        )}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_8px_minmax(0,1fr)] text-ink">
        {SIDES.map((side, i) => {
          const label: TeamLabel = matchup[side];
          const isAway = i === 1;
          return (
            <div key={side} className="contents">
              {isAway && <div aria-hidden="true" className="net" />}
              <div className={`p-3 sm:p-4 ${TEAM_BACKGROUND[label]} ${isAway ? 'text-right' : ''}`}>
                <div className={`flex h-14 items-center justify-between ${isAway ? 'flex-row-reverse' : ''}`}>
                  <span className="font-display text-[22px]">{label}</span>
                  {showInputs ? (
                    <input
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={3}
                      aria-label={`第 ${setNo} 局 ${label} 隊得分`}
                      aria-describedby={errorId}
                      aria-invalid={error !== ''}
                      value={draft[side]}
                      disabled={isSaving || pending !== null || isWaiting}
                      onChange={(event) => {
                        const value = event.target.value.replace(/\D/g, '');
                        setDraft((current) => ({ ...current, [side]: value }));
                        setError('');
                      }}
                      className="h-14 w-20 border-3 border-ink bg-line text-center disabled:opacity-50 font-display text-[28px] focus-visible:outline-ink"
                    />
                  ) : (
                    <span className="font-display text-[40px]">{score?.[side] ?? '–'}</span>
                  )}
                </div>
                {/* 分隔線畫在每個名字的外側，換行後落在邊緣的那條會被裁掉。 */}
                <div className="mt-2 overflow-hidden">
                  <ul
                    className={`flex flex-wrap text-sm leading-6 font-bold ${isAway ? '-mr-2 justify-end' : '-ml-2'}`}
                  >
                    {teams[label].map((name, index) => (
                      <li
                        key={`${name}-${index}`}
                        className={`relative px-2 before:absolute before:inset-y-1.5 before:w-px before:bg-ink/60 ${isAway ? 'before:right-0' : 'before:left-0'}`}
                      >
                        {name}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p id={errorId} aria-live="polite" className={error ? 'bg-ink py-2 font-bold text-team-a' : ''}>
        {error}
      </p>
      {pending ? (
        <div className="mt-2">
          <ConfirmPanel
            message="第一局勝隊會改變，第二、三局的比分會清空，需要重新填寫。"
            confirmLabel="更正並清空"
            isPending={isSaving}
            onCancel={handleCancelEdit}
            onConfirm={() => save(pending, true)}
          />
        </div>
      ) : (
        showInputs && (
          <div className="mt-2 flex gap-2">
            {isEditing && (
              <Button variant="secondary" onClick={handleCancelEdit} disabled={isSaving}>
                取消
              </Button>
            )}
            <Button type="submit" className="flex-1" disabled={isSaving || isWaiting}>
              {isWaiting
                ? `先完成第 ${blockingSet} 局`
                : isSaving
                  ? '儲存中…'
                  : `儲存第 ${setNo} 局`}
            </Button>
          </div>
        )
      )}
    </form>
  );
}
