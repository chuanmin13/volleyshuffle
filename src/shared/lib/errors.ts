/** 資料庫函式丟出的錯誤代碼，對應給使用者看的說明。 */
const MESSAGES: Record<string, string> = {
  NOT_ALLOWED: '你沒有權限執行這個操作',
  OWNER_ONLY: '只有主揪可以執行這個操作',
  INVITE_INVALID: '這個邀請連結已經過期或使用過，請主揪重新產生',
  INVALID_NAME: '場名需要 1 到 30 個字',
  INVALID_SLUG: '網址 ID 只能用 3 到 30 個小寫英文、數字或連字號',
  SLUG_TAKEN: '這個網址 ID 已經有人使用，請換一個',
  GROUP_LIMIT: '每個帳號最多建立 5 個場',
  PLAYER_EXISTS: '已經有同名的球員，請換個名字或加上暱稱',
  PLAYER_LIMIT: '每個場最多 100 位球員',
  GAME_LIMIT: '每個場最多 100 場活動，請先刪除不需要的活動',
  GAME_IN_PROGRESS: '已經有進行中的活動，請重新整理',
  WRONG_GAME_STATUS: '活動狀態已經改變，請重新整理',
  INVALID_TITLE: '活動文字最多 20 個字',
  INVALID_SLOTS: '名單有問題，請檢查後再試一次',
  PLAYER_NOT_IN_GROUP: '名單裡有不屬於這個場的球員，請重新整理',
  INVALID_SCORE: '比分必須是 0 以上的整數，而且不能相同',
  SET_NOT_READY: '請先完成第一局',
  ROUND_NOT_DONE: '上一輪還沒打完，請先填完三局比分',
  DRAW_STARTED: '已經開始抽籤，不能再重新分隊或換人',
  NOT_DRAWING: '這一輪已經抽完籤，請重新整理',
  TEAM_ALREADY_DRAWN: '這張名單已經抽過了',
  DRAW_INCOMPLETE: '全部抽完才能確認',
  DRAW_CHANGED: '抽籤狀態剛剛有更新，請再抽一次',
  ROUND_NOT_STARTED: '這一輪還在抽籤，請從抽籤頁換人',
  ROUND_ALREADY_DONE: '這一輪已經打完，只能整輪更正，請重新整理後再試',
  INVALID_BINDING: '綁定有問題，請檢查後再試一次',
  WINNER_CHANGED: '第一局勝隊會改變',
};

export interface AppError {
  code: string;
  message: string;
}

export function toAppError(error: { message: string; code?: string }): AppError {
  const message = MESSAGES[error.message];
  // 畫面只顯示通用說明，原始原因留在開發者工具，方便查問題。
  if (!message) console.error('Supabase error', error.code, error.message);
  return message
    ? { code: error.message, message }
    : { code: 'UNKNOWN', message: '連線或伺服器發生問題，請再試一次' };
}
