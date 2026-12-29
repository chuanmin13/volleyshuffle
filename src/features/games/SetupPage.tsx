import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import {
  addPlayer,
  countPlayers,
  getOpenTeam,
  keepKnownPlayers,
  parseRoster,
  removePlayer,
  TEAM_SIZE,
  TOTAL_SLOTS,
  toSlots,
} from '../../domain/roster';
import type { TeamLabel } from '../../domain/types';
import { formatDate } from '../../shared/lib/date';
import { useStoredState } from '../../shared/lib/useStoredState';
import { TEAM_BACKGROUND, TEAM_LABELS } from '../../shared/teamStyles';
import { Button } from '../../shared/ui/Button';
import { ConfirmPanel } from '../../shared/ui/ConfirmPanel';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { GenderDot } from '../../shared/ui/GenderDot';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import { TextField } from '../../shared/ui/TextField';
import { PlayerChips } from '../players/PlayerChips';
import { PlayerForm } from '../players/PlayerForm';
import {
  useAddPlayerMutation,
  useGetPlayersQuery,
  type PlayerInput,
} from '../players/playersApi';
import {
  useCancelGameMutation,
  useGetLastPlayerIdsQuery,
  useStartFirstRoundMutation,
} from './gamesApi';
import { useGame } from './useGame';

/** 球員多於這個數量才顯示搜尋。 */
const SEARCH_THRESHOLD = 12;

export function SetupPage() {
  const { group, game } = useGame();
  const navigate = useNavigate();
  const { data: players, error, refetch } = useGetPlayersQuery(group.id);
  const { data: lastIds = [] } = useGetLastPlayerIdsQuery(group.id);
  const [createPlayer] = useAddPlayerMutation();
  const [startRound, startState] = useStartFirstRoundMutation();
  const [cancelGame, cancelState] = useCancelGameMutation();
  const {
    value: draft,
    update: updateRoster,
    clear: clearDraft,
  } = useStoredState(`volleyshuffle:roster:${game.id}`, parseRoster);
  const [selected, setSelected] = useState<TeamLabel>('A');
  const [search, setSearch] = useState('');
  const [confirming, setConfirming] = useState<'start' | 'cancel' | null>(null);
  const [notice, setNotice] = useState('');

  const base = `/g/${group.slug}`;
  if (game.status !== 'setup') return <Navigate to={`${base}/${game.gameNo}`} replace />;
  if (!players) {
    return error ? (
      <main className="mx-auto max-w-md p-4">
        <ErrorPanel error={error} onRetry={refetch} />
      </main>
    ) : (
      <LoadingPage />
    );
  }

  const active = players.filter((player) => player.isActive);
  const byId = new Map(active.map((player) => [player.id, player]));
  const roster = keepKnownPlayers(draft, new Set(byId.keys()));
  const total = countPlayers(roster);
  /** 點球員時會加入的隊伍；正在看的隊伍滿了，就加入下一個未滿的隊。 */
  const team = getOpenTeam(roster, selected);
  const assigned = new Set(TEAM_LABELS.flatMap((label) => roster[label]));
  const available = active.filter(
    (player) => !assigned.has(player.id) && player.name.includes(search.trim()),
  );
  const recent = available.filter((player) => lastIds.includes(player.id));
  const others = available.filter((player) => !lastIds.includes(player.id));

  function assign(playerId: string) {
    if (total >= TOTAL_SLOTS) {
      setNotice('三隊都滿了，先移出一位再加入');
      return;
    }
    const next = addPlayer(roster, team, playerId);
    updateRoster(next);
    setSelected(getOpenTeam(next, team));
    setNotice('');
    setConfirming(null);
    setSearch('');
  }

  function unassign(label: TeamLabel, playerId: string) {
    updateRoster(removePlayer(roster, playerId));
    setSelected(label);
    setNotice('');
    setConfirming(null);
  }

  async function handleCreatePlayer(input: PlayerInput) {
    const result = await createPlayer({ groupId: group.id, ...input });
    if (result.error) return result.error.message ?? '新增失敗';
    if (total < TOTAL_SLOTS) {
      const next = addPlayer(roster, team, result.data.id);
      updateRoster(next);
      setSelected(getOpenTeam(next, team));
      setConfirming(null);
    }
    return '';
  }

  async function handleStart() {
    const result = await startRound({ gameId: game.id, slots: toSlots(roster) });
    if (result.error) return;
    clearDraft();
    navigate(`${base}/${game.gameNo}/r/1/sets`, { replace: true });
  }

  function handleStartClick() {
    if (total === 0) setNotice('請先加入球員');
    else if (total < TOTAL_SLOTS) setConfirming('start');
    else handleStart();
  }

  async function handleCancel() {
    const result = await cancelGame(game.id);
    if (result.error) return;
    clearDraft();
    navigate(base, { replace: true });
  }

  return (
    <>
      <PageHeader back={{ to: base, label: group.name }} title="第一輪名單" isCompact />
      <main className="mx-auto flex max-w-[1000px] flex-col gap-6 px-4 py-4 sm:px-6">
        <p className="text-[15px]">
          第 {game.gameNo} 次活動，{formatDate(game.playDate)}
          。依到場順序點名字，排進選取的隊伍。
        </p>

        <section aria-label="隊伍">
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {TEAM_LABELS.map((label) => (
              <button
                key={label}
                type="button"
                aria-pressed={selected === label}
                onClick={() => setSelected(label)}
                className={`flex min-h-13 items-center justify-between px-3 font-bold ${
                  selected === label ? `${TEAM_BACKGROUND[label]} text-ink` : 'bg-panel'
                }`}
              >
                <span>{label} 隊</span>
                <span>
                  {roster[label].length}/{TEAM_SIZE}
                </span>
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {TEAM_LABELS.map((label) => (
              <ol
                key={label}
                aria-label={`${label} 隊名單`}
                className={`grid grid-cols-2 gap-2 p-2 sm:grid-cols-1 ${
                  selected === label ? TEAM_BACKGROUND[label] : 'bg-panel max-sm:hidden'
                }`}
              >
                {Array.from({ length: TEAM_SIZE }, (_, index) => {
                  const player = byId.get(roster[label][index]);
                  return (
                    <li
                      key={index}
                      className="flex min-h-11 bg-ink text-[15px] font-bold"
                    >
                      {player ? (
                        <button
                          type="button"
                          aria-label={`將 ${player.name} 移出 ${label} 隊`}
                          onClick={() => unassign(label, player.id)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 px-3"
                        >
                          <GenderDot gender={player.gender} />
                          <span className="flex-1 truncate text-left">{player.name}</span>
                          <span aria-hidden="true">×</span>
                        </button>
                      ) : (
                        <span className="self-center px-3 font-medium">{index + 1}</span>
                      )}
                    </li>
                  );
                })}
              </ol>
            ))}
          </div>
        </section>

        <section aria-label="可加入的球員" className="flex flex-col gap-4">
          {team !== selected && (
            <p className="text-sm">
              {selected} 隊已滿，點球員會加入 {team} 隊。
            </p>
          )}
          {active.length > SEARCH_THRESHOLD && (
            <TextField
              label="搜尋球員"
              type="search"
              autoComplete="off"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          )}
          <PlayerChips title="上次名單" players={recent} onPick={assign} />
          <PlayerChips
            title={recent.length > 0 ? '其他常用球員' : '常用球員'}
            players={others}
            onPick={assign}
          />
          {search && available.length === 0 && (
            <p>找不到「{search}」，可以在下面新增。</p>
          )}
          <details className="bg-panel px-4" open={active.length === 0 || undefined}>
            <summary className="min-h-13 cursor-pointer py-3 font-bold">新增球員</summary>
            <div className="pb-4">
              <PlayerForm submitLabel="新增並排入" onSubmit={handleCreatePlayer} />
            </div>
          </details>
        </section>

        <section className="flex flex-col gap-3">
          <p aria-live="polite" className="font-bold">
            {notice}
          </p>
          {startState.error && <ErrorPanel error={startState.error} />}
          {confirming === 'start' ? (
            <ConfirmPanel
              message={`尚有 ${TOTAL_SLOTS - total} 個補位，仍要開始嗎？`}
              cancelLabel="繼續排名單"
              confirmLabel="開始第一輪"
              isPending={startState.isLoading}
              onCancel={() => setConfirming(null)}
              onConfirm={handleStart}
            />
          ) : (
            <Button onClick={handleStartClick} disabled={startState.isLoading}>
              開始第一輪（{total}/{TOTAL_SLOTS}）
            </Button>
          )}
          {cancelState.error && <ErrorPanel error={cancelState.error} />}
          {confirming === 'cancel' ? (
            <ConfirmPanel
              message="取消後，這次活動和排好的名單會刪除。常用球員不受影響。"
              cancelLabel="保留活動"
              confirmLabel="取消活動"
              isPending={cancelState.isLoading}
              onCancel={() => setConfirming(null)}
              onConfirm={handleCancel}
            />
          ) : (
            <button
              type="button"
              onClick={() => setConfirming('cancel')}
              className="min-h-11 self-center px-4 font-bold underline underline-offset-4"
            >
              取消這次活動
            </button>
          )}
        </section>
      </main>
    </>
  );
}
