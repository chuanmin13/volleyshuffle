import { Navigate, useNavigate, useSearchParams } from 'react-router';
import {
  countPlayers,
  fillLastTeam,
  keepKnownPlayers,
  parsePicked,
  parseRoster,
} from '../../domain/roster';
import { useStoredState } from '../../shared/lib/useStoredState';
import { TEAM_LABELS } from '../../shared/teamStyles';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { LoadingPage } from '../../shared/ui/LoadingPage';
import { PageHeader } from '../../shared/ui/PageHeader';
import { useGetPlayersQuery } from '../players/playersApi';
import { PickPlayers } from './PickPlayers';
import { TeamReview } from './TeamReview';
import { TeamSetup } from './TeamSetup';
import { useGame } from './useGame';

/** 開活動的三個步驟：選球員、排第一輪名單、確認。草稿都存在手機裡。 */
export function SetupPage() {
  const { group, game } = useGame();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data: players, error, refetch } = useGetPlayersQuery(group.id);
  const pickedDraft = useStoredState(`volleyshuffle:picked:${game.id}`, parsePicked);
  const rosterDraft = useStoredState(`volleyshuffle:roster:${game.id}`, parseRoster);

  const base = `/g/${group.slug}`;
  const setupPath = `${base}/${game.gameNo}/setup`;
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

  const byId = new Map(players.map((player) => [player.id, player]));
  const pickedIds =
    pickedDraft.value ?? TEAM_LABELS.flatMap((label) => rosterDraft.value[label]);
  const pickedPlayers = pickedIds.flatMap((id) => byId.get(id) ?? []);
  const picked = pickedPlayers.map((player) => player.id);
  // 改選球員後，沒選到的人也會離開隊伍。
  const roster = keepKnownPlayers(rosterDraft.value, new Set(picked));

  function clearDrafts() {
    pickedDraft.clear();
    rosterDraft.clear();
  }

  const step = params.get('step');
  const teamsPath = `${setupPath}?step=teams`;
  if (step === 'confirm') {
    if (picked.length === 0 || countPlayers(roster) < picked.length) {
      return <Navigate to={teamsPath} replace />;
    }
    return (
      <>
        <PageHeader
          back={{ to: teamsPath, label: '第一輪名單' }}
          title="確認名單"
          isCompact
        />
        <TeamReview
          players={pickedPlayers}
          roster={roster}
          editPath={teamsPath}
          onStarted={() => {
            clearDrafts();
            navigate(`${base}/${game.gameNo}/r/1/sets`, { replace: true });
          }}
        />
      </>
    );
  }
  if (step === 'teams') {
    if (picked.length === 0) return <Navigate to={setupPath} replace />;
    return (
      <>
        <PageHeader
          back={{ to: setupPath, label: '選擇球員' }}
          title="第一輪名單"
          isCompact
        />
        <TeamSetup
          players={pickedPlayers}
          roster={roster}
          onChange={rosterDraft.update}
          onNext={() => navigate(`${setupPath}?step=confirm`)}
        />
      </>
    );
  }
  return (
    <>
      <PageHeader back={{ to: base, label: group.name }} title="選擇球員" isCompact />
      <PickPlayers
        players={players}
        picked={picked}
        onChange={(ids) => {
          pickedDraft.update(ids);
          rosterDraft.update(keepKnownPlayers(roster, new Set(ids)));
        }}
        onNext={() => {
          // 回來換人時，新選的人直接補上空出來的位置。
          rosterDraft.update(fillLastTeam(roster, picked));
          navigate(teamsPath);
        }}
        onCancelled={() => {
          clearDrafts();
          navigate(base, { replace: true });
        }}
      />
    </>
  );
}
