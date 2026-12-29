export const PLAYER_NAME_LIMIT = 12;

/** 依姓名搜尋，不分大小寫；沒有輸入時回傳全部。 */
export function searchPlayers<T extends { name: string }>(
  players: T[],
  keyword: string,
): T[] {
  const text = keyword.trim().toLowerCase();
  return players.filter((player) => player.name.toLowerCase().includes(text));
}

/** 回傳錯誤說明，沒有問題則為空字串。 */
export function validatePlayerName(name: string): string {
  const length = [...name.trim()].length;
  if (length === 0) return '請輸入姓名';
  return length > PLAYER_NAME_LIMIT ? `姓名最多 ${PLAYER_NAME_LIMIT} 個字` : '';
}
