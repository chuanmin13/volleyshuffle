import type { ReactNode } from 'react';
import { getBlockingSet, getMatchup } from '../../domain/matchups';
import { calculatePoints } from '../../domain/points';
import type { GameSetScore, RoundScores, SetNo } from '../../domain/types';
import { TEAM_BACKGROUND, TEAM_LABELS, type TeamNames } from '../../shared/teamStyles';
import { SetCard, type SaveOutcome } from './SetCard';

interface SetsBoardProps {
  /** 第 1、2、3 局各自使用的名單。 */
  setTeams: TeamNames[];
  scores: RoundScores;
  isReadOnly?: boolean;
  onSave: (setNo: SetNo, score: GameSetScore, confirmReset: boolean) => Promise<SaveOutcome>;
  /** 顯示在本輪積分下方，例如下一步的按鈕。 */
  children?: ReactNode;
}

const SET_NOS: SetNo[] = [1, 2, 3];

/** 一輪三局的對戰表。只負責畫面，資料由外層提供。 */
export function SetsBoard({ setTeams, scores, isReadOnly, onSave, children }: SetsBoardProps) {
  // 同隊的人每局得分相同，用隊名當作代表計算即可。
  const points = calculatePoints([{ teams: { A: ['A'], B: ['B'], C: ['C'] }, scores }]);

  return (
    <main className="mx-auto grid max-w-[1200px] items-start gap-6 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex flex-col gap-5">
        {SET_NOS.map((setNo) => {
          const matchup = getMatchup(setNo, scores);
          return matchup ? (
            <SetCard
              key={`${setNo}-${matchup.away}`}
              setNo={setNo}
              matchup={matchup}
              score={scores[setNo - 1]}
              blockingSet={getBlockingSet(setNo, scores)}
              teams={setTeams[setNo - 1]}
              isReadOnly={isReadOnly}
              onSave={(score, confirmReset) => onSave(setNo, score, confirmReset)}
            />
          ) : (
            <section key={setNo} className="bg-panel p-4">
              <h2 className="text-[15px] font-bold">第 {setNo} 局</h2>
              <p className="mt-1 text-sm">C 隊對第一局{setNo === 2 ? '勝' : '敗'}隊</p>
            </section>
          );
        })}
      </div>

      <aside className="lg:sticky lg:top-4">
        <h2 className="text-lg font-black">本輪各隊得分</h2>
        <ul className="mt-2 grid grid-cols-3 text-ink lg:grid-cols-1">
          {TEAM_LABELS.map((label) => (
            <li
              key={label}
              className={`flex items-center justify-between p-3 ${TEAM_BACKGROUND[label]}`}
            >
              <span className="font-bold">{label} 隊</span>
              <span className="font-display text-[22px]">
                {points.find((team) => team.playerId === label)?.points ?? 0}
              </span>
            </li>
          ))}
        </ul>
        {children}
      </aside>
    </main>
  );
}
