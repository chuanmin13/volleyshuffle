import type { ReactNode } from 'react';
import type { GameRecord } from '../../domain/playerHistory';

interface HistoryTableProps {
  records: GameRecord[];
  renderGame: (record: GameRecord) => ReactNode;
}

/** 歷次活動的積分，欄位和總積分頁相同。 */
export function HistoryTable({ records, renderGame }: HistoryTableProps) {
  const roundCount = Math.max(...records.map((record) => record.byRound.length));
  const rounds = Array.from({ length: roundCount }, (_, index) => index + 1);
  // 超過三輪時，手機放不下各輪分數，只留總分。
  const roundCell = roundCount > 3 ? 'max-sm:hidden' : '';

  return (
    <table className="w-full table-fixed text-right text-[15px]">
      <thead className="text-[13px]">
        <tr>
          <th scope="col" className="py-2 text-left">
            活動
          </th>
          {rounds.map((roundNo) => (
            <th key={roundNo} scope="col" className={`w-10 sm:w-16 ${roundCell}`}>
              <abbr title={`第 ${roundNo} 輪`} className="no-underline">
                R{roundNo}
              </abbr>
            </th>
          ))}
          <th scope="col" className="w-14 sm:w-20">
            總分
          </th>
        </tr>
      </thead>
      <tbody>
        {records.map((record) => (
          <tr key={record.gameNo} className="border-t border-line/20">
            <th scope="row" className="text-left">
              {renderGame(record)}
            </th>
            {rounds.map((roundNo) => (
              <td key={roundNo} className={roundCell}>
                {record.byRound[roundNo - 1] ?? '–'}
              </td>
            ))}
            <td className="font-display">{record.points}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
