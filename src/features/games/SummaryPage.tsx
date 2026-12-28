import { useState } from 'react';
import { calculatePoints, rankPlayers, type RankedPlayer } from '../../domain/points';
import { toSummaryText } from '../../domain/summary';
import { formatDate } from '../../shared/lib/date';
import { Button } from '../../shared/ui/Button';
import { ConfirmPanel } from '../../shared/ui/ConfirmPanel';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { GenderDot } from '../../shared/ui/GenderDot';
import { PageHeader } from '../../shared/ui/PageHeader';
import { DeleteGame } from './DeleteGame';
import { GameMeta } from './GameMeta';
import { useReopenGameMutation } from './gamesApi';
import { RoundNav } from './RoundNav';
import { getGamePlayers, toPlayedRounds } from './roundView';
import { useGame } from './useGame';

/** 頒獎台由左到右為排序後的第 2、1、3 位。 */
const PODIUM_ORDER = [1, 0, 2];
/** 依名次決定高度和上緣深淺，同分並列時會一樣高。 */
const PODIUM_STYLES = ['h-20 border-line', 'h-17 border-line/60', 'h-15 border-line/30'];

export function SummaryPage() {
  const { group, game, rounds } = useGame();
  const [reopenGame, { isLoading, error }] = useReopenGameMutation();
  const [isConfirming, setIsConfirming] = useState(false);
  const [notice, setNotice] = useState('');

  const played = rounds.filter((round) => round.status !== 'drawing');
  const names = getGamePlayers(rounds);
  const ranked = rankPlayers(calculatePoints(toPlayedRounds(rounds)));
  const isFinished = game.status === 'finished';
  const hasScores = ranked.some((player) => player.points > 0);
  // 超過三輪時，手機放不下各輪分數，只留總分。
  const roundCell = played.length > 3 ? 'max-sm:hidden' : '';

  async function handleCopy() {
    const title = `${group.name} ${formatDate(game.playDate)}`;
    try {
      await navigator.clipboard.writeText(toSummaryText(title, ranked, names));
      setNotice('已複製，可以貼到群組');
    } catch {
      setNotice('這個瀏覽器不能直接複製，請改用截圖');
    }
  }

  async function handleReopen() {
    const result = await reopenGame(game.id);
    if (!result.error) setIsConfirming(false);
  }

  return (
    <>
      <PageHeader back={{ to: `/g/${group.slug}`, label: group.name }} title="總積分" />
      <RoundNav current="summary" />
      <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-4">
        <GameMeta game={game} showStatus />
        {hasScores && ranked.length >= 3 && <Podium ranked={ranked} names={names} />}
        {ranked.length === 0 ? (
          <p>還沒有積分。</p>
        ) : (
          <table className="w-full table-fixed text-right text-[15px]">
            <thead className="text-[13px]">
              <tr>
                <th scope="col" className="w-10 py-2 text-left">名次</th>
                <th scope="col" className="text-left">球員</th>
                {played.map((round) => (
                  <th key={round.id} scope="col" className={`w-10 sm:w-16 ${roundCell}`}>
                    <abbr title={`第 ${round.roundNo} 輪`} className="no-underline">
                      R{round.roundNo}
                    </abbr>
                  </th>
                ))}
                <th scope="col" className="w-14 sm:w-20">總分</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((player) => {
                const person = names.get(player.playerId);
                return (
                  <tr key={player.playerId} className="h-11 border-t border-line/20">
                    <td className="text-left">{player.rank}</td>
                    <th scope="row" className="text-left">
                      <span className="flex items-center gap-2">
                        {person && <GenderDot gender={person.gender} />}
                        <span className="truncate font-bold">{person?.name}</span>
                      </span>
                    </th>
                    {player.byRound.map((points, index) => (
                      <td key={played[index].id} className={roundCell}>
                        {points ?? '–'}
                      </td>
                    ))}
                    <td className="font-display">{player.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {hasScores && <Button onClick={handleCopy}>複製文字</Button>}
        <p aria-live="polite" className="text-sm font-bold">
          {notice}
        </p>
        {error && <ErrorPanel error={error} />}
        {isFinished &&
          (isConfirming ? (
            <ConfirmPanel
              message="重新開啟後可以更正比分，或繼續打下一輪。"
              confirmLabel="重新開啟"
              isPending={isLoading}
              onCancel={() => setIsConfirming(false)}
              onConfirm={handleReopen}
            />
          ) : (
            <Button variant="secondary" onClick={() => setIsConfirming(true)}>
              重新開啟活動
            </Button>
          ))}
        {isFinished && group.isOwner && <DeleteGame />}
      </main>
    </>
  );
}

interface PodiumProps {
  ranked: RankedPlayer[];
  names: Map<string, { name: string }>;
}

function Podium({ ranked, names }: PodiumProps) {
  return (
    <ol aria-label="前三位" className="grid grid-cols-3 items-end gap-1 text-center">
      {PODIUM_ORDER.map((index) => {
        const player = ranked[index];
        return (
          <li key={index} className={`min-w-0 border-t-4 bg-panel px-2 pt-1.5 ${PODIUM_STYLES[player.rank - 1]}`}>
            <p className="truncate text-[15px] font-bold">
              <span className="sr-only">第 </span>
              <span className="mr-1.5 text-[13px] font-medium">{player.rank}</span>
              <span className="sr-only">名，</span>
              {names.get(player.playerId)?.name}
            </p>
            <p className="font-display text-base">{player.points}</p>
          </li>
        );
      })}
    </ol>
  );
}
