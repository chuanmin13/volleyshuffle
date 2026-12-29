export const GAME_TITLE_LIMIT = 20;

/** 回傳錯誤說明，沒有問題則為空字串。文字為選填。 */
export function validateGameTitle(title: string): string {
  return [...title.trim()].length > GAME_TITLE_LIMIT
    ? `活動文字最多 ${GAME_TITLE_LIMIT} 個字`
    : '';
}

interface NamedGame {
  playDate: string;
  title?: string | null;
}

/** 活動名稱：日期，有填文字時接在後面。 */
export function getGameName({ playDate, title }: NamedGame): string {
  const date = playDate.replaceAll('-', '/');
  return title ? `${date} ${title}` : date;
}
