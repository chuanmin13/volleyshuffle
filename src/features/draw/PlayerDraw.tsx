import { useState } from 'react';
import { getStrengths } from '../../domain/balance/cost';
import {
  arrangeUndrawn,
  createDrawPools,
  packPools,
  ROW_SIZE,
  type DrawPerson,
} from '../../domain/playerDraw';
import { calculatePoints } from '../../domain/points';
import type { TeamLabel } from '../../domain/types';
import { TEAM_BACKGROUND, TEAM_LABELS } from '../../shared/teamStyles';
import { ErrorPanel } from '../../shared/ui/ErrorPanel';
import { useDrawSlotMutation, type Round } from '../games/gamesApi';
import { toPlayedRounds } from '../games/roundView';
import { useGame } from '../games/useGame';
import { pickCardDesigns } from './cardDesigns';
import { DrawActions } from './DrawActions';
import { DrawTile } from './DrawTile';

/** 綁定組每組有三張卡可以選。 */
const BOUND_CARDS = [1, 2, 3];

interface Person extends DrawPerson {
  name: string;
  /** 抽到的字母；還沒抽為 null，畫面上不能透露目前的安排。 */
  label: TeamLabel | null;
}

/** 個人抽：綁定組先抽，其他人在積分相近的一池裡各抽一張。 */
export function PlayerDraw({ round }: { round: Round }) {
  const { game, rounds, isRefreshing } = useGame();
  const [drawSlot, drawState] = useDrawSlotMutation();
  /** 手動點選的人；抽完後從這裡往下找下一位。 */
  const [choice, setChoice] = useState<number | null>(null);
  const [last, setLast] = useState<{ name: string; label: TeamLabel } | null>(null);
  const [redraws, setRedraws] = useState(0);

  const people = getPeople(round, rounds);
  const { bound, pools } = createDrawPools(people);
  const rows = packPools(pools);
  // 綁定組以第一個人代表，全部依畫面順序排列。
  const order = [...bound.map((members) => members[0]), ...rows.flat(2)];
  const undrawn = order.filter((person) => person.label === null);
  const isBoundTurn = bound.some(([first]) => first.label === null);
  const current = getCurrent();
  const drawnCount = people.filter((person) => person.label !== null).length;
  const isBusy = drawState.isLoading || isRefreshing;
  const designs = pickCardDesigns(
    `${round.id}:${redraws}`,
    people.length + bound.length * 3,
  );
  const hasAverage = people.some((person) => person.isAverage);

  function getCurrent(): Person | undefined {
    const start = order.findIndex((person) => person.slotNo === choice);
    const next = [...order.slice(Math.max(start, 0)), ...order].find(
      (person) => person.label === null,
    );
    // 綁定的人抽完之前，不能先抽個人。
    return isBoundTurn && next?.bindGroup === null ? undrawn[0] : next;
  }

  function getUnitName(person: Person): string {
    if (person.bindGroup === null) return person.name;
    return people
      .filter((item) => item.bindGroup === person.bindGroup)
      .map((item) => item.name)
      .join('、');
  }

  async function handleDraw(cardNo: number) {
    if (!current || isBusy) return;
    setChoice(current.slotNo);
    const result = await drawSlot({
      gameId: game.id,
      roundId: round.id,
      slotNo: current.slotNo,
      cardNo,
      teams: arrangeUndrawn(people),
    });
    setLast(result.data ? { name: getUnitName(current), label: result.data } : null);
  }

  function handleReset() {
    setRedraws((count) => count + 1);
    setChoice(null);
    setLast(null);
  }

  return (
    <>
      {drawState.error && <ErrorPanel error={drawState.error} />}
      <div className="mx-auto flex w-full max-w-2xl items-start justify-between gap-3">
        <p aria-live="polite" className="text-[15px] leading-6">
          {last && (
            <>
              <b>{last.name}</b> 抽到 {last.label}
              {current ? '，' : '。'}
            </>
          )}
          {current ? (
            <>
              輪到 <b>{getUnitName(current)}</b>
            </>
          ) : (
            <b>確認後開打</b>
          )}
        </p>
        <ul
          aria-label="各隊人數"
          className="flex shrink-0 gap-1 text-[13px] font-black text-ink"
        >
          {TEAM_LABELS.map((label) => (
            <li key={label} className={`px-1.5 leading-6 ${TEAM_BACKGROUND[label]}`}>
              {label} {people.filter((person) => person.label === label).length}
            </li>
          ))}
        </ul>
      </div>

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
        {bound.map((members, index) => {
          const [first] = members;
          const names = getUnitName(first);
          const isCurrent = current?.slotNo === first.slotNo;
          return first.label ? (
            <section
              key={first.slotNo}
              aria-label={`綁定：${names}`}
              className={`flex min-h-14 items-center justify-between gap-3 px-3 text-ink ${TEAM_BACKGROUND[first.label]}`}
            >
              <span className="py-1 leading-5 font-black">{names}</span>
              <span className="font-display text-2xl">{first.label}</span>
            </section>
          ) : (
            <section
              key={first.slotNo}
              aria-label={`綁定：${names}`}
              className={`flex min-h-14 items-center justify-between gap-3 border-2 bg-panel px-2.5 py-1 ${isCurrent ? 'border-line' : 'border-transparent'}`}
            >
              <button
                type="button"
                aria-pressed={isCurrent}
                onClick={() => setChoice(first.slotNo)}
                className="min-h-11 min-w-0 flex-1 text-left leading-5"
              >
                <span className="block text-[13px]">綁定，一起抽一張</span>
                <span className="block font-black">{names}</span>
              </button>
              <span className="grid shrink-0 grid-cols-[repeat(3,3rem)] gap-1.5">
                {BOUND_CARDS.map((cardNo) => (
                  <DrawTile
                    key={cardNo}
                    result={null}
                    design={designs[people.length + index * 3 + cardNo - 1]}
                    ariaLabel={`${names}，翻開第 ${cardNo} 張卡`}
                    isDisabled={!isCurrent}
                    onDraw={() => handleDraw(cardNo)}
                  />
                ))}
              </span>
            </section>
          );
        })}

        {rows.map((row) => (
          <div key={row[0][0].slotNo} className="flex gap-4">
            {row.map((pool) => (
              <Pool
                key={pool[0].slotNo}
                pool={pool}
                firstCard={order.indexOf(pool[0]) - bound.length + 1}
                designs={designs}
                currentSlot={current?.slotNo}
                isLocked={isBoundTurn}
                onSelect={setChoice}
                onDraw={handleDraw}
              />
            ))}
          </div>
        ))}
      </div>
      <DrawActions
        round={round}
        drawn={drawnCount}
        total={people.length}
        resetMessage="所有人抽到的結果都會清掉，重新抽一次。"
        isBusy={isBusy}
        onReset={handleReset}
      />
      {hasAverage && (
        <p className="text-[13px]">補位和剛加入的人沒有積分，用平均分決定跟誰一起抽。</p>
      )}
    </>
  );
}

function getPeople(round: Round, rounds: Round[]): (Person & { isAverage: boolean })[] {
  const previous = rounds.filter((item) => item.roundNo < round.roundNo);
  const played = new Map(
    calculatePoints(toPlayedRounds(previous)).map((player) => [player.playerId, player]),
  );
  const slots = round.teams.flatMap((team) =>
    team.slots.map((slot) => {
      const player = played.get(slot.playerId ?? '');
      return {
        ...slot,
        teamLabel: team.label,
        points: player?.points ?? 0,
        setsPlayed: player?.setsPlayed ?? 0,
      };
    }),
  );
  const strengths = getStrengths(slots, previous.length * 2);
  return slots.map((slot, index) => ({
    slotNo: slot.slotNo,
    playerId: slot.playerId,
    name: slot.name,
    gender: slot.gender,
    bindGroup: slot.bindGroup,
    draftTeam: slot.draftTeam,
    cardNo: slot.drawnCard,
    label: slot.drawnCard === null ? null : slot.teamLabel,
    strength: strengths[index],
    isAverage: slot.setsPlayed === 0,
  }));
}

interface PoolProps {
  pool: Person[];
  /** 這一池第一張卡的位置，每張卡在整頁有固定編號。 */
  firstCard: number;
  designs: number[];
  currentSlot: number | undefined;
  /** 綁定組還沒抽完。 */
  isLocked: boolean;
  onSelect: (slotNo: number) => void;
  onDraw: (cardNo: number) => void;
}

function Pool({
  pool,
  firstCard,
  designs,
  currentSlot,
  isLocked,
  onSelect,
  onDraw,
}: PoolProps) {
  const isCurrentPool = pool.some((person) => person.slotNo === currentSlot);
  const title = getPoolTitle(pool);
  // 超過一列時平均分成幾列，避免最後一列只剩一兩張。
  const columns = Math.ceil(pool.length / Math.ceil(pool.length / ROW_SIZE));

  return (
    <section
      aria-label={title}
      className="flex min-w-0 flex-col"
      style={{ flex: `${pool.length} ${pool.length} 0` }}
    >
      <h2 className="truncate text-[13px] leading-4 font-bold">{title}</h2>
      {/* 名字依長度排列，不和下面的卡片對齊，避免看起來像已經配好。 */}
      <ul className="mt-1 mb-2 flex flex-wrap gap-1.5">
        {pool.map((person) => {
          const isCurrent = person.slotNo === currentSlot;
          return (
            <li key={person.slotNo} className="flex max-w-full">
              <button
                type="button"
                aria-pressed={isCurrent}
                disabled={isLocked || person.label !== null}
                onClick={() => onSelect(person.slotNo)}
                className={`h-7 truncate px-1.5 text-sm font-bold ${
                  isCurrent ? 'bg-line text-ink' : 'bg-panel'
                } ${person.label ? 'opacity-40' : ''}`}
              >
                {person.name}
              </button>
            </li>
          );
        })}
      </ul>
      <ul
        className="mt-auto grid gap-1.5"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {pool.map((_, index) => {
          const cardNo = firstCard + index;
          const owner = pool.find((person) => person.cardNo === cardNo);
          return (
            <li key={cardNo} className="min-w-0">
              <DrawTile
                result={owner?.label ? { label: owner.label, name: owner.name } : null}
                design={designs[cardNo - 1]}
                ariaLabel={`${title}，翻開第 ${index + 1} 張卡`}
                isDisabled={!isCurrentPool}
                onDraw={() => onDraw(cardNo)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function getPoolTitle(pool: Person[]): string {
  const points = pool.map((person) => Math.round(person.strength));
  const min = Math.min(...points);
  const max = Math.max(...points);
  const prefix = pool.every((person) => person.gender === 'F') ? '女生 ' : '';
  return `${prefix}${min === max ? min : `${min}–${max}`} 分`;
}
