import type { ReactNode } from 'react';
import { getMonthCells, getToday, getWeekday, shiftMonth, WEEKDAYS } from '../lib/date';

interface CalendarProps {
  /** 顯示的月份，YYYY-MM */
  month: string;
  onMonthChange: (month: string) => void;
  /** 選取的日期，YYYY-MM-DD */
  value: string;
  onSelect: (date: string) => void;
  /** 有活動的日期，以圓形底色標示。 */
  marked: Set<string>;
}

/** 整月的日曆，從星期一開始。過去又沒有活動的日期不能點。 */
export function Calendar({
  month,
  onMonthChange,
  value,
  onSelect,
  marked,
}: CalendarProps) {
  const today = getToday();
  const [year, monthNo] = month.split('-').map(Number);

  return (
    <section aria-label="日曆">
      <div className="flex items-center justify-between">
        <h2 aria-live="polite" className="text-xl font-black">
          {year} 年 {monthNo} 月
        </h2>
        <div className="-mr-2 flex">
          <MonthButton
            label="上個月"
            onClick={() => onMonthChange(shiftMonth(month, -1))}
          >
            <span className="border-y-6 border-r-9 border-y-transparent border-r-line" />
          </MonthButton>
          <MonthButton label="下個月" onClick={() => onMonthChange(shiftMonth(month, 1))}>
            <span className="border-y-6 border-l-9 border-y-transparent border-l-line" />
          </MonthButton>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-7 text-center text-[13px] font-bold text-line/60"
      >
        {[...WEEKDAYS.slice(1), WEEKDAYS[0]].map((weekday) => (
          <span key={weekday} className="py-2">
            {weekday}
          </span>
        ))}
      </div>
      <div key={month} className="grid grid-cols-7 motion-safe:animate-fade-in">
        {getMonthCells(month).map((date, index) =>
          date ? (
            <button
              key={date}
              type="button"
              aria-pressed={date === value}
              disabled={date < today && !marked.has(date)}
              aria-label={getDayLabel(date, today, marked.has(date))}
              onClick={() => onSelect(date)}
              className="group flex h-12 items-center justify-center disabled:cursor-default disabled:text-line/40"
            >
              <span
                className={`flex size-10 items-center justify-center rounded-full border-2 border-transparent text-[15px] font-bold group-aria-pressed:border-team-a ${marked.has(date) ? 'bg-cobalt' : ''}`}
              >
                <span className={date === today ? 'underline underline-offset-4' : ''}>
                  {Number(date.slice(8))}
                </span>
              </span>
            </button>
          ) : (
            <span key={`blank-${index}`} />
          ),
        )}
      </div>
    </section>
  );
}

function getDayLabel(date: string, today: string, isMarked: boolean): string {
  return [
    `${Number(date.slice(5, 7))}月${Number(date.slice(8))}日，星期${WEEKDAYS[getWeekday(date)]}`,
    date === today && '今天',
    isMarked && '有活動',
  ]
    .filter(Boolean)
    .join('，');
}

interface MonthButtonProps {
  label: string;
  onClick: () => void;
  children: ReactNode;
}

function MonthButton({ label, onClick, children }: MonthButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 items-center justify-center"
    >
      {children}
    </button>
  );
}
