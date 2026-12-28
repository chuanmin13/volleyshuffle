import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/** 登入失敗時，網址會帶回錯誤。要在 Supabase 處理網址之前先讀取。 */
export const hasLoginError = [window.location.search, window.location.hash.slice(1)].some(
  (part) => new URLSearchParams(part).has('error'),
);

/** 缺少環境變數時為 null，畫面會顯示設定提示。 */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { flowType: 'pkce' } }) : null;

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new Error('尚未設定 Supabase 環境變數');
  return supabase;
}
