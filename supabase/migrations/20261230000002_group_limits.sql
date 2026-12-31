-- 限制每個場的資料量，避免有人塞滿共用的資料庫：
-- 姓名 1 到 12 個字、每個場最多 100 位球員和 100 場活動。
begin;

-- 和前端的 PLAYER_NAME_LIMIT 相同。not valid：不檢查已有的資料，只限制之後的新增和修改。
alter table public.players
  add constraint players_name_check
  check (char_length(name) between 1 and 12) not valid;

-- 先鎖定場再計算，同時新增時才不會一起超過上限。
create function public.limit_group_players()
returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  perform 1 from public.groups where id = new.group_id for update;
  if (select count(*) from public.players where group_id = new.group_id) >= 100 then
    raise exception 'PLAYER_LIMIT';
  end if;
  return new;
end;
$$;

revoke execute on function public.limit_group_players()
  from public, anon, authenticated;

-- 球員不能換場（20261230000001），所以只需要檢查新增。
create trigger limit_group_players
  before insert on public.players
  for each row execute function public.limit_group_players();

-- 只加上活動數量檢查，其餘和 20261229000003 相同。刪除活動後可以再建立。
create or replace function public.create_game(p_group uuid, p_date date, p_title text default '')
returns int language plpgsql security definer
set search_path = '' as $$
declare
  v_no int;
  v_title text := btrim(coalesce(p_title, ''));
begin
  if not public.is_group_member(p_group) then
    raise exception 'NOT_ALLOWED';
  end if;
  if char_length(v_title) > 20 then
    raise exception 'INVALID_TITLE';
  end if;
  perform 1 from public.groups where id = p_group for update;
  if exists (select 1 from public.games
             where group_id = p_group and status <> 'finished') then
    raise exception 'GAME_IN_PROGRESS';
  end if;
  if (select count(*) from public.games where group_id = p_group) >= 100 then
    raise exception 'GAME_LIMIT';
  end if;
  select coalesce(max(game_no), 0) + 1 into v_no
    from public.games where group_id = p_group;
  insert into public.games (group_id, game_no, play_date, title)
    values (p_group, v_no, p_date, v_title);
  return v_no;
end;
$$;

commit;
