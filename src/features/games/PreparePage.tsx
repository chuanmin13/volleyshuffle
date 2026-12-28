import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import {
  addBinding,
  BINDING_MAX,
  BINDING_MIN,
  createDraft,
  dropPlayer,
  includePlayer,
  parseDraft,
  removeBinding,
  type NextRoundDraft,
} from '../../domain/nextRound';
import { TOTAL_SLOTS } from '../../domain/roster';
import type { Gender } from '../../domain/types';
import { useStoredState } from '../../shared/lib/useStoredState';
import { Button } from '../../shared/ui/Button';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { GenderDot } from '../../shared/ui/GenderDot';
import { VOLLEYBALL_OUTLINE, VOLLEYBALL_SEAMS } from '../../shared/ui/volleyballPaths';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import { PlayerChips } from '../players/PlayerChips';
import { PlayerForm } from '../players/PlayerForm';
import {
  useAddPlayerMutation,
  useGetPlayersQuery,
  type PlayerInput,
} from '../players/playersApi';
import type { Round } from './gamesApi';
import { RankingList } from './RankingList';
import { getGamePlayers } from './roundView';
import { useGame } from './useGame';
import { useSplitTeams } from './useSplitTeams';

/** 確認這一輪可以設定，再顯示內容。 */
export function PreparePage() {
  const { group, game, rounds, isRefreshing } = useGame();
  const roundNo = Number(useParams().roundNo);
  const last = rounds.at(-1);
  const isNext = last?.status === 'done' && roundNo === last.roundNo + 1;
  const isUndrawn =
    last?.status === 'drawing' &&
    roundNo === last.roundNo &&
    last.teams.every((team) => team.label === null);

  if (game.status === 'active' && last && (isNext || isUndrawn)) {
    return <PrepareRound key={roundNo} roundNo={roundNo} source={last} />;
  }
  if (isRefreshing) return <LoadingPage />;
  return <Navigate to={`/g/${group.slug}/${game.gameNo}`} replace />;
}

interface PrepareRoundProps {
  roundNo: number;
  /** 名單和綁定的預設來源：上一輪，或這一輪已分好但還沒抽籤的結果。 */
  source: Round;
}

type Mode = 'view' | 'roster' | 'binding';

function PrepareRound({ roundNo, source }: PrepareRoundProps) {
  const { group, game, rounds } = useGame();
  const navigate = useNavigate();
  const {
    data: groupPlayers = [],
    error: playersError,
    refetch,
  } = useGetPlayersQuery(group.id);
  const [createPlayer] = useAddPlayerMutation();
  const { split, isSplitting, error } = useSplitTeams();
  const [mode, setMode] = useState<Mode>('view');
  const [picked, setPicked] = useState<string[]>([]);
  const stored = useStoredState<NextRoundDraft | null>(
    `volleyshuffle:next:${game.id}:${roundNo}`,
    parseDraft,
  );
  const saved = stored.value ?? createDraft(source.teams.flatMap((team) => team.slots));
  /** 調整名單時先改這份，按「完成調整」才套用，取消則捨棄。 */
  const [editing, setEditing] = useState<NextRoundDraft | null>(null);
  const draft = editing ?? saved;
  const [isOpen, setIsOpen] = useState(false);

  const previous = rounds.filter((round) => round.roundNo < roundNo);
  const gamePath = `/g/${group.slug}/${game.gameNo}`;
  // 當日姓名優先，還沒上場的人用常用球員的姓名。
  const people = new Map<string, { name: string; gender: Gender }>([
    ...groupPlayers.map((player) => [player.id, player] as const),
    ...getGamePlayers(rounds),
  ]);
  const roster = draft.playerIds.map((id) => ({
    id,
    name: people.get(id)?.name ?? '載入中',
    gender: people.get(id)?.gender ?? ('M' as const),
  }));
  const available = groupPlayers.filter(
    (player) => player.isActive && !draft.playerIds.includes(player.id),
  );
  const bound = new Set(draft.bindings.flat());
  const vacancies = TOTAL_SLOTS - draft.playerIds.length;
  const canBind = picked.length >= BINDING_MIN && picked.length <= BINDING_MAX;

  function changeMode(next: Mode) {
    setMode(next);
    setPicked([]);
    setEditing(next === 'roster' ? saved : null);
  }

  function handleFinishRoster() {
    if (editing) stored.update(editing);
    changeMode('view');
  }

  function togglePick(playerId: string) {
    setPicked((ids) =>
      ids.includes(playerId) ? ids.filter((id) => id !== playerId) : [...ids, playerId],
    );
  }

  function handleBind() {
    stored.update(addBinding(draft, picked));
    changeMode('view');
  }

  async function handleCreatePlayer(input: PlayerInput) {
    const result = await createPlayer({ groupId: group.id, ...input });
    if (result.error) return result.error.message ?? '新增失敗';
    setEditing((current) => includePlayer(current ?? saved, result.data.id));
    return '';
  }

  async function handleSplit() {
    const genders = new Map([...people].map(([id, { gender }]) => [id, gender]));
    const savedRoundNo = await split({ draft, genders, previous });
    if (savedRoundNo === null) return;
    stored.clear();
    navigate(`${gamePath}/r/${savedRoundNo}/draw`);
  }

  return (
    <>
      <PageHeader
        back={{
          to: `${gamePath}/r/${roundNo - 1}/sets`,
          label: `第 ${roundNo - 1} 輪對戰`,
        }}
        title={`準備第 ${roundNo} 輪`}
      />
      <main className="mx-auto grid max-w-[1200px] items-start gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-8">
          {playersError && <ErrorPanel error={playersError} onRetry={refetch} />}

          <section className="flex flex-col gap-3">
            {error && <ErrorPanel error={{ message: error }} />}
            <Button
              variant="accent"
              onClick={handleSplit}
              disabled={isSplitting || mode !== 'view' || roster.length === 0}
              className="flex min-h-24 items-center justify-center gap-4 border-4 border-line"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-11 shrink-0">
                <path
                  d={VOLLEYBALL_OUTLINE + VOLLEYBALL_SEAMS}
                  fill="none"
                  className="stroke-line"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-2xl">{isSplitting ? '分隊中…' : '開始分隊'}</span>
            </Button>
            {mode !== 'view' && (
              <p className="text-sm">
                先{mode === 'roster' ? '完成或取消名單調整' : '完成或取消綁定'}
                ，再開始分隊。
              </p>
            )}
          </section>

          <button
            type="button"
            aria-expanded={isOpen}
            disabled={mode !== 'view'}
            onClick={() => setIsOpen(!isOpen)}
            className="flex min-h-14 items-center gap-3 bg-panel px-4 py-2 text-left"
          >
            <span
              aria-hidden="true"
              className={`shrink-0 border-y-6 border-l-9 border-y-transparent border-l-line ${isOpen ? 'rotate-90' : ''}`}
            />
            <span>
              <span className="block font-black">名單與綁定</span>
              <span className="block text-sm">
                {draft.playerIds.length} 人{vacancies > 0 && `，${vacancies} 個補位`}，
                {draft.bindings.length > 0
                  ? `${draft.bindings.length} 組綁定`
                  : '沒有綁定'}
              </span>
            </span>
          </button>

          {isOpen && (
            <div className="flex flex-col gap-8">
              <section aria-label="名單">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-black">
                    名單 {draft.playerIds.length}/{TOTAL_SLOTS}
                  </h2>
                  {mode === 'roster' ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => changeMode('view')}
                        className="min-h-11 border border-line/40 px-4 text-sm font-bold"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={handleFinishRoster}
                        className="min-h-11 bg-line px-4 text-sm font-black text-ink"
                      >
                        完成調整
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => changeMode('roster')}
                      className="min-h-11 border border-line/40 px-4 text-sm font-bold"
                    >
                      調整名單
                    </button>
                  )}
                </div>
                <p aria-live="polite" className="mt-1 text-sm">
                  {mode === 'roster' && '點名字移出名單，再從下面加入替換的人。'}
                  {mode === 'binding' &&
                    `選 ${BINDING_MIN} 到 ${BINDING_MAX} 位要同隊的人。`}
                  {mode === 'view' && vacancies > 0 && `${vacancies} 個位置由補位上場。`}
                </p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {roster.map(({ id, name, gender }) => {
                    const isPicked = picked.includes(id);
                    const isBound = bound.has(id);
                    const content = (
                      <>
                        <GenderDot gender={gender} />
                        <span>{name}</span>
                        {mode === 'roster' && <span aria-hidden="true">×</span>}
                        {isPicked && <span aria-hidden="true">✓</span>}
                      </>
                    );
                    const style =
                      'flex min-h-11 items-center gap-2 px-3 text-[15px] font-bold';
                    if (mode === 'view' || (mode === 'binding' && isBound)) {
                      return (
                        <li
                          key={id}
                          className={`${style} bg-panel ${mode === 'binding' ? 'opacity-50' : ''}`}
                        >
                          {content}
                        </li>
                      );
                    }
                    return (
                      <li key={id}>
                        <button
                          type="button"
                          aria-pressed={mode === 'binding' ? isPicked : undefined}
                          aria-label={mode === 'roster' ? `移出 ${name}` : undefined}
                          onClick={() =>
                            mode === 'roster'
                              ? setEditing(dropPlayer(draft, id))
                              : togglePick(id)
                          }
                          className={`${style} border ${
                            isPicked
                              ? 'border-line bg-line/15'
                              : 'border-line/40 bg-panel'
                          }`}
                        >
                          {content}
                        </button>
                      </li>
                    );
                  })}
                </ul>
                {mode === 'roster' && (
                  <div className="mt-5 flex flex-col gap-4">
                    {vacancies === 0 ? (
                      <p className="text-sm">名單滿了，先移出一位才能加入。</p>
                    ) : (
                      <PlayerChips
                        title="加入球員"
                        players={available}
                        onPick={(id) => setEditing(includePlayer(draft, id))}
                      />
                    )}
                    {vacancies > 0 && (
                      <details className="bg-panel px-4">
                        <summary className="min-h-13 cursor-pointer py-3 font-bold">
                          新增球員
                        </summary>
                        <div className="pb-4">
                          <PlayerForm
                            submitLabel="新增並加入"
                            onSubmit={handleCreatePlayer}
                          />
                        </div>
                      </details>
                    )}
                  </div>
                )}
              </section>

              {/* 調整名單時先收起，避免和「取消」互相影響。 */}
              {mode !== 'roster' && (
                <section aria-label="綁定">
                  <h2 className="text-lg font-black">綁定同隊</h2>
                  {draft.bindings.length === 0 && mode !== 'binding' && (
                    <p className="mt-1 text-sm">
                      沒有綁定。需要固定同隊的人可以綁在一起。
                    </p>
                  )}
                  <ul className="mt-3 flex flex-col gap-2">
                    {draft.bindings.map((ids, index) => (
                      <li
                        key={ids.join()}
                        className="flex min-h-13 items-center gap-3 bg-panel px-4"
                      >
                        <span className="flex-1 py-2 font-bold">
                          {ids.map((id) => people.get(id)?.name).join('、')}
                        </span>
                        <button
                          type="button"
                          aria-label={`解除第 ${index + 1} 組綁定`}
                          onClick={() => stored.update(removeBinding(draft, index))}
                          className="-mr-3 min-h-11 px-3 text-sm font-bold text-pink"
                        >
                          解除
                        </button>
                      </li>
                    ))}
                  </ul>
                  {mode === 'binding' ? (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <Button variant="secondary" onClick={() => changeMode('view')}>
                        取消
                      </Button>
                      <Button onClick={handleBind} disabled={!canBind}>
                        綁定 {picked.length} 人
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="secondary"
                      className="mt-3 w-full"
                      onClick={() => changeMode('binding')}
                    >
                      新增綁定
                    </Button>
                  )}
                </section>
              )}
            </div>
          )}
        </div>

        <aside>
          <h2 className="mb-2 text-lg font-black">目前積分</h2>
          <RankingList rounds={previous} />
        </aside>
      </main>
    </>
  );
}
