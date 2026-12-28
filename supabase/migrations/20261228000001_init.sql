-- VolleyShuffle 初始資料庫：資料表、積分 view、RLS、RPC。
-- 可在 Supabase 的 SQL Editor 一次執行；任何一步失敗都會整份還原。
begin;

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,30}$'),
  name text not null,
  share_code text not null unique
    default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner', 'editor')),
  primary key (group_id, user_id)
);

create table public.players (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  name text not null,
  gender text not null check (gender in ('M', 'F')),
  is_active boolean not null default true,
  unique (group_id, name)
);

create table public.games (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups on delete cascade,
  game_no int not null,
  play_date date not null,
  status text not null default 'setup'
    check (status in ('setup', 'active', 'finished')),
  settings jsonb not null default
    '{"lastRoundWeight":5,"olderRoundWeight":2,"tolerance":3}',
  finished_at timestamptz,
  unique (group_id, game_no)
);
create unique index one_open_game_per_group
  on public.games (group_id) where status <> 'finished';

create table public.game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games on delete cascade,
  player_id uuid not null references public.players,
  display_name text not null,
  gender text not null check (gender in ('M', 'F')),
  unique (game_id, player_id)
);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games on delete cascade,
  round_no int not null check (round_no >= 1),
  status text not null default 'drawing'
    check (status in ('drawing', 'playing', 'done')),
  unique (game_id, round_no)
);

create table public.round_teams (
  round_id uuid not null references public.rounds on delete cascade,
  draft_team int not null check (draft_team between 1 and 3),
  label text check (label in ('A', 'B', 'C')),
  card_no int check (card_no between 1 and 3),
  primary key (round_id, draft_team),
  unique (round_id, label),
  unique (round_id, card_no)
);

create table public.round_slots (
  round_id uuid not null,
  slot_no int not null check (slot_no between 1 and 18),
  draft_team int not null,
  game_player_id uuid references public.game_players,
  bind_group int,
  primary key (round_id, slot_no),
  unique (round_id, game_player_id),
  foreign key (round_id, draft_team)
    references public.round_teams on delete cascade,
  check (bind_group is null or game_player_id is not null)
);

create table public.sets (
  round_id uuid not null references public.rounds on delete cascade,
  set_no int not null check (set_no between 1 and 3),
  home_label text not null check (home_label in ('A', 'B', 'C')),
  away_label text not null check (away_label in ('A', 'B', 'C')),
  home_score int check (home_score >= 0),
  away_score int check (away_score >= 0),
  primary key (round_id, set_no),
  check (home_label <> away_label),
  check ((home_score is null) = (away_score is null)),
  check (home_score <> away_score)
);

create view public.game_player_points
with (security_invoker = true) as
select
  gp.game_id,
  gp.id as game_player_id,
  gp.display_name,
  r.round_no,
  coalesce(sum(case when st.home_label = rt.label
    then st.home_score else st.away_score end), 0)::int as points,
  count(st.set_no)::int as sets_played
from public.game_players gp
join public.round_slots rs on rs.game_player_id = gp.id
join public.rounds r on r.id = rs.round_id
join public.round_teams rt
  on rt.round_id = rs.round_id and rt.draft_team = rs.draft_team
left join public.sets st
  on st.round_id = rs.round_id
  and rt.label in (st.home_label, st.away_label)
  and st.home_score is not null
group by gp.id, r.id;

create function public.is_group_member(gid uuid)
returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1 from public.group_members
    where group_id = gid and user_id = (select auth.uid())
  );
$$;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.players enable row level security;
alter table public.games enable row level security;
alter table public.game_players enable row level security;
alter table public.rounds enable row level security;
alter table public.round_teams enable row level security;
alter table public.round_slots enable row level security;
alter table public.sets enable row level security;

create policy read_groups on public.groups for select to authenticated
  using (public.is_group_member(id));
create policy read_members on public.group_members for select to authenticated
  using (public.is_group_member(group_id));
create policy read_players on public.players for select to authenticated
  using (public.is_group_member(group_id));
create policy add_players on public.players for insert to authenticated
  with check (public.is_group_member(group_id));
create policy edit_players on public.players for update to authenticated
  using (public.is_group_member(group_id))
  with check (public.is_group_member(group_id));
create policy read_games on public.games for select to authenticated
  using (public.is_group_member(group_id));

-- 以下子查詢同樣受上層資料表的 RLS 限制
create policy read_game_players on public.game_players
  for select to authenticated
  using (exists (select 1 from public.games gm where gm.id = game_id));
create policy read_rounds on public.rounds for select to authenticated
  using (exists (select 1 from public.games gm where gm.id = game_id));
create policy read_round_teams on public.round_teams
  for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));
create policy read_round_slots on public.round_slots
  for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));
create policy read_sets on public.sets for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update on public.players to authenticated;

create function public.assert_round_editor(p_round uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  if not exists (
    select 1 from public.rounds r
    join public.games gm on gm.id = r.game_id
    where r.id = p_round and gm.status = 'active'
      and public.is_group_member(gm.group_id)
  ) then
    raise exception 'NOT_ALLOWED';
  end if;
end;
$$;

create function public.draw_card(p_round uuid, p_team int, p_card int)
returns text language plpgsql security definer
set search_path = '' as $$
declare
  v_status text;
  v_label text;
begin
  perform public.assert_round_editor(p_round);
  select status into v_status from public.rounds
    where id = p_round for update;
  if v_status <> 'drawing' then
    raise exception 'NOT_DRAWING';
  end if;

  if not exists (
    select 1 from public.round_teams
    where round_id = p_round and draft_team = p_team and label is null
  ) then
    raise exception 'TEAM_ALREADY_DRAWN';
  end if;

  select l into v_label
  from unnest(array['A', 'B', 'C']) as l
  where not exists (
    select 1 from public.round_teams t
    where t.round_id = p_round and t.label = l
  )
  order by random() limit 1;

  update public.round_teams set label = v_label, card_no = p_card
    where round_id = p_round and draft_team = p_team;
  return v_label;
end;
$$;

create function public.confirm_draw(p_round uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.assert_round_editor(p_round);
  perform 1 from public.rounds
    where id = p_round and status = 'drawing' for update;
  if not found then
    raise exception 'NOT_DRAWING';
  end if;
  if (select count(label) from public.round_teams
      where round_id = p_round) <> 3 then
    raise exception 'DRAW_INCOMPLETE';
  end if;
  insert into public.sets (round_id, set_no, home_label, away_label)
    values (p_round, 1, 'A', 'B');
  update public.rounds set status = 'playing' where id = p_round;
end;
$$;

create function public.save_set_score(
  p_round uuid, p_set int, p_home int, p_away int,
  p_confirm_reset boolean default false
)
returns void language plpgsql security definer
set search_path = '' as $$
declare
  v_winner text;
  v_old_winner text;
begin
  perform public.assert_round_editor(p_round);
  perform 1 from public.rounds where id = p_round for update;

  if p_home is null or p_away is null
     or p_home < 0 or p_away < 0 or p_home = p_away then
    raise exception 'INVALID_SCORE';
  end if;

  update public.sets set home_score = p_home, away_score = p_away
    where round_id = p_round and set_no = p_set;
  if not found then
    raise exception 'SET_NOT_READY';
  end if;

  if p_set = 1 then
    v_winner := case when p_home > p_away then 'A' else 'B' end;
    select away_label into v_old_winner from public.sets
      where round_id = p_round and set_no = 2;

    if v_old_winner <> v_winner then
      if not p_confirm_reset and exists (
        select 1 from public.sets
        where round_id = p_round and set_no > 1
          and home_score is not null
      ) then
        raise exception 'WINNER_CHANGED';
      end if;
      delete from public.sets where round_id = p_round and set_no > 1;
    end if;

    insert into public.sets (round_id, set_no, home_label, away_label)
    values
      (p_round, 2, 'C', v_winner),
      (p_round, 3, 'C', case v_winner when 'A' then 'B' else 'A' end)
    on conflict do nothing;
  end if;

  update public.rounds set status = case
    when (select count(home_score) from public.sets
          where round_id = p_round) = 3 then 'done'
    else 'playing' end
  where id = p_round;
end;
$$;

create function public.create_group(p_name text, p_slug text)
returns text language plpgsql security definer
set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_name text := btrim(p_name);
  v_group uuid;
begin
  if v_user is null then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_name is null or char_length(v_name) not between 1 and 30 then
    raise exception 'INVALID_NAME';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9-]{3,30}$' then
    raise exception 'INVALID_SLUG';
  end if;

  -- 避免同一帳號同時送出多次而超過上限
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  if (select count(*) from public.group_members
      where user_id = v_user and role = 'owner') >= 5 then
    raise exception 'GROUP_LIMIT';
  end if;

  begin
    insert into public.groups (name, slug) values (v_name, p_slug)
      returning id into v_group;
  exception when unique_violation then
    raise exception 'SLUG_TAKEN';
  end;
  insert into public.group_members (group_id, user_id, role)
    values (v_group, v_user, 'owner');
  return p_slug;
end;
$$;

create function public.create_game(p_group uuid, p_date date)
returns int language plpgsql security definer
set search_path = '' as $$
declare
  v_no int;
begin
  if not public.is_group_member(p_group) then
    raise exception 'NOT_ALLOWED';
  end if;
  perform 1 from public.groups where id = p_group for update;
  if exists (select 1 from public.games
             where group_id = p_group and status <> 'finished') then
    raise exception 'GAME_IN_PROGRESS';
  end if;
  select coalesce(max(game_no), 0) + 1 into v_no
    from public.games where group_id = p_group;
  insert into public.games (group_id, game_no, play_date)
    values (p_group, v_no, p_date);
  return v_no;
end;
$$;

-- 鎖定活動，並確認呼叫者有權限、活動處於指定狀態
create function public.lock_game(p_game uuid, p_status text)
returns uuid language plpgsql security definer
set search_path = '' as $$
declare
  v_group uuid;
  v_status text;
begin
  select group_id, status into v_group, v_status
    from public.games where id = p_game for update;
  if v_group is null or not public.is_group_member(v_group) then
    raise exception 'NOT_ALLOWED';
  end if;
  if v_status <> p_status then
    raise exception 'WRONG_GAME_STATUS';
  end if;
  return v_group;
end;
$$;

-- 檢查並寫入一輪的 18 個位置，同時保存當日球員姓名
create function public.write_round_slots(
  p_game uuid, p_group uuid, p_round uuid, p_slots jsonb
)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  if p_slots is null or jsonb_typeof(p_slots) <> 'array'
     or jsonb_array_length(p_slots) <> 18 then
    raise exception 'INVALID_SLOTS';
  end if;

  create temp table if not exists pg_temp.new_slots (
    slot_no int, draft_team int, player_id uuid, bind_group int
  ) on commit drop;
  delete from pg_temp.new_slots;
  insert into pg_temp.new_slots
    select "slotNo", "draftTeam", "playerId", "bindGroup"
    from jsonb_to_recordset(p_slots) as x(
      "slotNo" int, "draftTeam" int, "playerId" uuid, "bindGroup" int
    );

  if (select count(distinct slot_no) from pg_temp.new_slots
      where slot_no between 1 and 18) <> 18
     or exists (
       select 1 from generate_series(1, 3) as team
       where (select count(*) from pg_temp.new_slots
              where draft_team = team) <> 6
     )
     or (select count(player_id) <> count(distinct player_id)
         from pg_temp.new_slots)
     or (select count(player_id) = 0 from pg_temp.new_slots) then
    raise exception 'INVALID_SLOTS';
  end if;

  if exists (
    select 1 from pg_temp.new_slots s
    where s.player_id is not null and not exists (
      select 1 from public.players p
      where p.id = s.player_id and p.group_id = p_group
    )
  ) then
    raise exception 'PLAYER_NOT_IN_GROUP';
  end if;

  if exists (
    select 1 from pg_temp.new_slots
    where bind_group is not null
    group by bind_group
    having count(*) not between 2 and 6
      or count(distinct draft_team) > 1
      or count(player_id) <> count(*)
  ) then
    raise exception 'INVALID_BINDING';
  end if;

  insert into public.game_players (game_id, player_id, display_name, gender)
    select p_game, p.id, p.name, p.gender
    from pg_temp.new_slots s
    join public.players p on p.id = s.player_id
    on conflict (game_id, player_id) do nothing;

  insert into public.round_slots
    (round_id, slot_no, draft_team, game_player_id, bind_group)
    select p_round, s.slot_no, s.draft_team, gp.id, s.bind_group
    from pg_temp.new_slots s
    left join public.game_players gp
      on gp.game_id = p_game and gp.player_id = s.player_id;
end;
$$;

create function public.start_first_round(p_game uuid, p_slots jsonb)
returns void language plpgsql security definer
set search_path = '' as $$
declare
  v_group uuid := public.lock_game(p_game, 'setup');
  v_round uuid;
begin
  insert into public.rounds (game_id, round_no, status)
    values (p_game, 1, 'playing') returning id into v_round;
  insert into public.round_teams (round_id, draft_team, label)
    values (v_round, 1, 'A'), (v_round, 2, 'B'), (v_round, 3, 'C');
  perform public.write_round_slots(p_game, v_group, v_round, p_slots);
  insert into public.sets (round_id, set_no, home_label, away_label)
    values (v_round, 1, 'A', 'B');
  update public.games set status = 'active' where id = p_game;
end;
$$;

-- 儲存分隊結果，回傳輪次。還沒抽卡時可以重複呼叫，會覆蓋上一次的結果
create function public.save_round_draft(p_game uuid, p_slots jsonb)
returns int language plpgsql security definer
set search_path = '' as $$
declare
  v_group uuid := public.lock_game(p_game, 'active');
  v_last public.rounds;
  v_no int;
  v_round uuid;
begin
  select * into v_last from public.rounds
    where game_id = p_game order by round_no desc limit 1 for update;

  if v_last.status = 'drawing' then
    if exists (select 1 from public.round_teams
               where round_id = v_last.id and label is not null) then
      raise exception 'DRAW_STARTED';
    end if;
    delete from public.rounds where id = v_last.id;
    v_no := v_last.round_no;
  elsif v_last.status = 'done' then
    v_no := v_last.round_no + 1;
  else
    raise exception 'ROUND_NOT_DONE';
  end if;

  insert into public.rounds (game_id, round_no)
    values (p_game, v_no) returning id into v_round;
  insert into public.round_teams (round_id, draft_team)
    select v_round, team from generate_series(1, 3) as team;
  perform public.write_round_slots(p_game, v_group, v_round, p_slots);
  return v_no;
end;
$$;

-- 還沒開打的活動可以取消
create function public.cancel_game(p_game uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.lock_game(p_game, 'setup');
  delete from public.games where id = p_game;
end;
$$;

create function public.finish_game(p_game uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.lock_game(p_game, 'active');
  -- 分好隊但還沒開打的那一輪不保留
  delete from public.rounds where game_id = p_game and status = 'drawing';
  update public.games set status = 'finished', finished_at = now()
    where id = p_game;
end;
$$;

create function public.reopen_game(p_game uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.lock_game(p_game, 'finished');
  update public.games set status = 'active', finished_at = null
    where id = p_game;
exception when unique_violation then
  raise exception 'GAME_IN_PROGRESS';
end;
$$;

-- 先撤銷全部執行權限，再只開放前端需要的函式。
-- lock_game、write_round_slots、assert_round_editor 只供內部使用。
revoke execute on all functions in schema public
  from public, anon, authenticated;
grant execute on function
  public.is_group_member(uuid),
  public.create_group(text, text),
  public.create_game(uuid, date),
  public.start_first_round(uuid, jsonb),
  public.save_round_draft(uuid, jsonb),
  public.cancel_game(uuid),
  public.finish_game(uuid),
  public.reopen_game(uuid),
  public.draw_card(uuid, int, int),
  public.confirm_draw(uuid),
  public.save_set_score(uuid, int, int, int, boolean)
to authenticated;

commit;
