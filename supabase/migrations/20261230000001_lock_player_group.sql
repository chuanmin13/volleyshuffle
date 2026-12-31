-- 球員不能搬到別的場。policy 只檢查「改之前」和「改之後」的場各自有沒有權限，
-- 同時管理兩個場的人可以藉此搬走球員，所以改由欄位權限限制。
begin;

-- 前端只需要新增這三個欄位，以及修改姓名和性別
revoke insert, update on public.players from authenticated;
grant insert (group_id, name, gender), update (name, gender)
  on public.players to authenticated;

-- 只更新球員所屬場的活動。之前已經被搬走的球員改名時，不會再寫進原本的場。
create or replace function public.sync_game_players()
returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  update public.game_players
    set display_name = new.name, gender = new.gender
    where player_id = new.id
      and game_id in (select id from public.games where group_id = new.group_id);
  return null;
end;
$$;

commit;
