-- 對戰中調整名單。
-- round_slots 永遠是目前的名單；中途換人時，已打完的局把當時的名單存進 set_slots，
-- 所以離開的人保留已得的分數，接替的人從下一局開始計分。
begin;

create table public.set_slots (
  round_id uuid not null,
  set_no int not null,
  slot_no int not null check (slot_no between 1 and 18),
  draft_team int not null check (draft_team between 1 and 3),
  game_player_id uuid references public.game_players,
  primary key (round_id, set_no, slot_no),
  foreign key (round_id, set_no) references public.sets on delete cascade
);

alter table public.set_slots enable row level security;
create policy read_set_slots on public.set_slots for select to authenticated
  using (exists (select 1 from public.rounds r where r.id = round_id));
revoke all on public.set_slots from anon, authenticated;
grant select on public.set_slots to authenticated;

create or replace view public.game_player_points
with (security_invoker = true) as
with lineup as (
  -- 每局使用的名單：有存當時名單的用它，否則用目前的名單
  select ss.round_id, ss.set_no, ss.draft_team, ss.game_player_id
  from public.set_slots ss
  union all
  select st.round_id, st.set_no, rs.draft_team, rs.game_player_id
  from public.sets st
  join public.round_slots rs on rs.round_id = st.round_id
  where not exists (
    select 1 from public.set_slots ss
    where ss.round_id = st.round_id and ss.set_no = st.set_no
  )
),
entries as (
  select l.round_id, l.game_player_id,
    case when st.home_label = rt.label
      then st.home_score else st.away_score end as points
  from lineup l
  join public.sets st on st.round_id = l.round_id and st.set_no = l.set_no
  join public.round_teams rt
    on rt.round_id = l.round_id and rt.draft_team = l.draft_team
  where st.home_score is not null
    and rt.label in (st.home_label, st.away_label)
  union all
  -- 已在名單上、但還沒有得分的人也要列出
  select rs.round_id, rs.game_player_id, null
  from public.round_slots rs
)
select
  gp.game_id,
  gp.id as game_player_id,
  gp.display_name,
  r.round_no,
  coalesce(sum(e.points), 0)::int as points,
  count(e.points)::int as sets_played
from entries e
join public.game_players gp on gp.id = e.game_player_id
join public.rounds r on r.id = e.round_id
group by gp.id, r.id;

-- p_whole_round = false：從下一局開始生效，已打完的局不變
-- p_whole_round = true ：整輪更正，所有局都改用新名單
create function public.save_round_lineup(
  p_round uuid, p_slots jsonb, p_whole_round boolean default false
)
returns void language plpgsql security definer
set search_path = '' as $$
declare
  v_game uuid;
  v_group uuid;
  v_status text;
begin
  perform public.assert_round_editor(p_round);
  select r.game_id, r.status into v_game, v_status
    from public.rounds r where r.id = p_round for update;
  select gm.group_id into v_group from public.games gm where gm.id = v_game;

  if v_status = 'drawing' then
    raise exception 'ROUND_NOT_STARTED';
  end if;

  if p_whole_round then
    delete from public.set_slots where round_id = p_round;
  elsif v_status = 'done' then
    raise exception 'ROUND_ALREADY_DONE';
  else
    insert into public.set_slots
      (round_id, set_no, slot_no, draft_team, game_player_id)
      select st.round_id, st.set_no, rs.slot_no, rs.draft_team, rs.game_player_id
      from public.sets st
      join public.round_slots rs on rs.round_id = st.round_id
      where st.round_id = p_round
        and st.home_score is not null
        and not exists (
          select 1 from public.set_slots ss
          where ss.round_id = st.round_id and ss.set_no = st.set_no
        );
  end if;

  delete from public.round_slots where round_id = p_round;
  perform public.write_round_slots(v_game, v_group, p_round, p_slots);
end;
$$;

revoke execute on function public.save_round_lineup(uuid, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.save_round_lineup(uuid, jsonb, boolean)
  to authenticated;

commit;
