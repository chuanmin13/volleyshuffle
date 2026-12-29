export const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

/** YYYY-MM-DD。月份從 1 開始。 */
function toDateText(year: number, month: number, day: number): string {
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

/** 手機所在時區的今天，格式為 YYYY-MM-DD。 */
export function getToday(now = new Date()): string {
  return toDateText(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** 星期幾，0 為星期日。以 UTC 計算，不受時區影響。 */
export function getWeekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** 換到前後幾個月，格式為 YYYY-MM。 */
export function shiftMonth(month: string, offset: number): string {
  const [year, value] = month.split('-').map(Number);
  const target = new Date(Date.UTC(year, value - 1 + offset, 1));
  return toDateText(target.getUTCFullYear(), target.getUTCMonth() + 1, 1).slice(0, 7);
}

/** 例如「1月3日（日）」。 */
export function formatDayTitle(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${month}月${day}日（${WEEKDAYS[getWeekday(date)]}）`;
}

/** 一個月的所有日期，前面以 null 補到星期一開始。 */
export function getMonthCells(month: string): (string | null)[] {
  const [year, value] = month.split('-').map(Number);
  const dayCount = new Date(Date.UTC(year, value, 0)).getUTCDate();
  const blanks = (getWeekday(`${month}-01`) + 6) % 7;
  return [
    ...new Array<null>(blanks).fill(null),
    ...Array.from({ length: dayCount }, (_, index) => toDateText(year, value, index + 1)),
  ];
}
