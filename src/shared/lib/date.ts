/** 手機所在時區的今天，格式為 YYYY-MM-DD。 */
export function getToday(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** 直接處理字串，避免時區造成日期差一天。 */
export function formatDate(date: string): string {
  return date.replaceAll('-', '/');
}
