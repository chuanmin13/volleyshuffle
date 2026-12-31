-- 活動日期只接受 2000 到 2099 年。Postgres 的 date 還接受 infinity 和五位數年份，
-- 日曆算不出這種月份，整個場首頁會打不開。
-- 已經有超出範圍的活動時，這個檔案會執行失敗，請先取消該活動或改正日期再執行。
begin;

alter table public.games
  add constraint games_play_date_check
  check (play_date between '2000-01-01' and '2099-12-31');

commit;
