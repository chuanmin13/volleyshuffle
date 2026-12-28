import type { TeamLabel } from '../domain/types';

export const TEAM_LABELS: TeamLabel[] = ['A', 'B', 'C'];

export const TEAM_BACKGROUND: Record<TeamLabel, string> = {
  A: 'bg-team-a',
  B: 'bg-team-b',
  C: 'bg-team-c',
};

export const TEAM_STROKE: Record<TeamLabel, string> = {
  A: 'stroke-team-a',
  B: 'stroke-team-b',
  C: 'stroke-team-c',
};

/** 各隊名單上顯示的姓名，補位以「補位」表示。 */
export type TeamNames = Record<TeamLabel, string[]>;
