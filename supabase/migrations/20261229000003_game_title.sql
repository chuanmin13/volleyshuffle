-- 活動可以加上選填的文字，顯示在日期後面。沒有填則為空字串。
begin;

alter table public.games
  add column title text not null default ''
  check (char_length(title) <= 20);

-- 參數增加，所以先移除舊的。p_title 有預設值，舊版前端仍可使用。
drop function public.create_game(uuid, date);

create function public.create_game(p_group uuid, p_date date, p_title text default '')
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
  select coalesce(max(game_no), 0) + 1 into v_no
    from public.games where group_id = p_group;
  insert into public.games (group_id, game_no, play_date, title)
    values (p_group, v_no, p_date, v_title);
  return v_no;
end;
$$;

revoke execute on function public.create_game(uuid, date, text)
  from public, anon, authenticated;
grant execute on function public.create_game(uuid, date, text) to authenticated;

commit;
