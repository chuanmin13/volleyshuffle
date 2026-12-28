import type { PlayedRound, TeamPlayerIds } from '../../domain/points';
import type { Gender, TeamLabel } from '../../domain/types';
import type { TeamNames } from '../../shared/teamStyles';
import type { Round, RoundSlot } from './gamesApi';

/** 某一局使用的名單；沒有指定局次時為目前名單。 */
function getTeamSlots(round: Round, setIndex?: number): Record<TeamLabel, RoundSlot[]> {
  const snapshot = setIndex === undefined ? null : round.setSlots[setIndex];
  const slotsOf = (label: TeamLabel) => {
    const team = round.teams.find((item) => item.label === label);
    if (!team) return [];
    return snapshot?.filter((slot) => slot.draftTeam === team.draftTeam) ?? team.slots;
  };
  return { A: slotsOf('A'), B: slotsOf('B'), C: slotsOf('C') };
}

function toPlayerIds(teams: Record<TeamLabel, RoundSlot[]>): TeamPlayerIds {
  const ids = (label: TeamLabel) => teams[label].flatMap((slot) => slot.playerId ?? []);
  return { A: ids('A'), B: ids('B'), C: ids('C') };
}

export function getTeamNames(round: Round, setIndex?: number): TeamNames {
  const teams = getTeamSlots(round, setIndex);
  const names = (label: TeamLabel) => teams[label].map((slot) => slot.name);
  return { A: names('A'), B: names('B'), C: names('C') };
}

/** 已經抽完籤的輪次，用來計算積分和同隊紀錄。 */
export function toPlayedRounds(rounds: Round[]): PlayedRound[] {
  return rounds
    .filter((round) => round.status !== 'drawing')
    .map((round) => ({
      teams: toPlayerIds(getTeamSlots(round)),
      scores: round.scores,
      setTeams: round.setSlots.map((slots, index) =>
        slots ? toPlayerIds(getTeamSlots(round, index)) : null,
      ),
    }));
}

/** 這次活動出現過的球員，姓名以當日為準。 */
export function getGamePlayers(rounds: Round[]): Map<string, { name: string; gender: Gender }> {
  const players = new Map<string, { name: string; gender: Gender }>();
  const slots = rounds.flatMap((round) => [
    ...round.teams.flatMap((team) => team.slots),
    ...round.setSlots.flatMap((items) => items ?? []),
  ]);
  for (const { playerId, name, gender } of slots) {
    if (playerId && gender) players.set(playerId, { name, gender });
  }
  return players;
}

export function getRoundPath(gamePath: string, round: Round): string {
  return `${gamePath}/r/${round.roundNo}/${round.status === 'drawing' ? 'draw' : 'sets'}`;
}
