import { useEffect, useState } from 'react';
import {
  addPlayer,
  countPlayers,
  fillLastTeam,
  getOpenTeam,
  removePlayer,
  TEAM_SIZE,
  type RosterDraft,
} from '../../domain/roster';
import type { TeamLabel } from '../../domain/types';
import { TEAM_BACKGROUND, TEAM_LABELS } from '../../shared/teamStyles';
import { Button } from '../../shared/ui/Button';
import { GenderDot } from '../../shared/ui/GenderDot';
import { PLAYER_GRID, PlayerCard } from '../players/PlayerCard';
import type { Player } from '../players/playersApi';

interface TeamSetupProps {
  /** 這次要打球的人，依選取順序。 */
  players: Player[];
  roster: RosterDraft;
  onChange: (roster: RosterDraft) => void;
  /** 所有人都排好，前往確認。 */
  onNext: () => void;
}

/** 開活動第二步：排 A、B 兩隊，剩下的人自動帶入 C 隊。 */
export function TeamSetup({ players, roster, onChange, onNext }: TeamSetupProps) {
  const [selected, setSelected] = useState<TeamLabel>(() => getOpenTeam(roster, 'A'));
  const [notice, setNotice] = useState('');

  const byId = new Map(players.map((player) => [player.id, player]));
  /** 正在看的隊伍滿了，就加入下一個未滿的隊。 */
  const team = getOpenTeam(roster, selected);
  const assigned = new Set(TEAM_LABELS.flatMap((label) => roster[label]));
  const waiting = players.filter((player) => !assigned.has(player.id));
  const isComplete = waiting.length === 0;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  function assign(playerId: string) {
    const added = addPlayer(roster, team, playerId);
    const next = fillLastTeam(
      added,
      players.map((player) => player.id),
    );
    const filled = countPlayers(next) - countPlayers(added);
    const nextTeam = getOpenTeam(next, team);
    onChange(next);
    setSelected(nextTeam);
    setNotice(
      filled > 0 ? `剩下的 ${filled} 人已自動帶入 ${getOpenTeam(added, team)} 隊` : '',
    );
  }

  function unassign(label: TeamLabel, playerId: string) {
    onChange(removePlayer(roster, playerId));
    setSelected(label);
    setNotice('');
  }

  function handleNext() {
    if (isComplete) onNext();
    else setNotice(`還有 ${waiting.length} 人沒排進隊伍`);
  }

  return (
    <main className="mx-auto flex max-w-[1000px] flex-col gap-5 px-4 pt-4 pb-8 sm:px-6">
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
            <TeamList
              key={label}
              label={label}
              playerIds={roster[label]}
              byId={byId}
              onRemove={unassign}
              className={`grid-cols-2 ${
                selected === label ? TEAM_BACKGROUND[label] : 'bg-panel max-sm:hidden'
              }`}
            />
          ))}
        </div>
      </section>

      <p aria-live="polite" className="text-[15px] font-bold empty:hidden">
        {notice ||
          (isComplete
            ? '三隊都排好了，請確認名單'
            : `點名字排進隊伍。排滿兩隊，剩下的人會自動帶入`)}
      </p>
      {!isComplete && (
        <section aria-label="還沒排的球員">
          <h2 className="mb-2 font-black">
            <span className="sr-only">已排 </span>
            {players.length - waiting.length}/{players.length}
          </h2>
          <ul className={PLAYER_GRID}>
            {waiting.map((player) => (
              <li key={player.id} className="flex">
                <PlayerCard player={player} onClick={() => assign(player.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <Button variant={isComplete ? 'primary' : 'secondary'} onClick={handleNext}>
        確認名單
      </Button>
    </main>
  );
}

interface TeamListProps {
  label: TeamLabel;
  playerIds: string[];
  byId: Map<string, Player>;
  onRemove: (label: TeamLabel, playerId: string) => void;
  className: string;
}

/** 一隊的 6 個位置，點名字移出。 */
function TeamList({ label, playerIds, byId, onRemove, className }: TeamListProps) {
  return (
    <ol
      aria-label={`${label} 隊名單`}
      className={`grid gap-2 p-2 sm:grid-cols-1 ${className}`}
    >
      {Array.from({ length: TEAM_SIZE }, (_, index) => {
        const player = byId.get(playerIds[index]);
        return (
          <li key={index} className="flex min-h-11 bg-ink text-[15px] font-bold">
            {player ? (
              <button
                type="button"
                aria-label={`將 ${player.name} 移出 ${label} 隊`}
                onClick={() => onRemove(label, player.id)}
                className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1 text-left leading-5"
              >
                <GenderDot gender={player.gender} />
                <span className="min-w-0 flex-1 break-all">{player.name}</span>
                <span aria-hidden="true">×</span>
              </button>
            ) : (
              <span className="self-center px-2.5 font-medium">{index + 1}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
