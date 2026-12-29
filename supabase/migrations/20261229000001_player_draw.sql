-- 個人抽：每個人抽自己的卡，綁定的人一起抽一張。
-- round_slots.card_no 是抽到的卡片位置，null 代表還沒抽；整隊抽時一律為 null。
begin;

alter table public.round_slots
  add column card_no int check (card_no between 1 and 18);

-- p_teams 是 18 個位置各自的隊伍（1 到 3，依 slot_no 排列）。
-- 前端每次抽之前會重新隨機安排還沒抽的人，已經抽過的人不能變。
create function public.draw_slot(
  p_round uuid, p_slot int, p_card int, p_teams int[]
)
returns text language plpgsql security definer
set search_path = '' as $$
declare
  v_status text;
  v_labels int;
  v_drawn int;
  v_bind int;
  v_label text;
begin
  perform public.assert_round_editor(p_round);
  select status into v_status from public.rounds
    where id = p_round for update;
  if v_status <> 'drawing' then
    raise exception 'NOT_DRAWING';
  end if;

  if p_card is null or p_teams is null
     or coalesce(array_length(p_teams, 1), 0) <> 18
     or exists (
       select 1 from generate_series(1, 3) as team
       where (select count(*) from unnest(p_teams) as t where t = team) <> 6
     ) then
    raise exception 'INVALID_SLOTS';
  end if;

  select count(label) into v_labels from public.round_teams
    where round_id = p_round;
  select count(card_no) into v_drawn from public.round_slots
    where round_id = p_round;
  -- 已經用整隊抽開始了
  if v_drawn = 0 and v_labels > 0 then
    raise exception 'DRAW_CHANGED';
  end if;

  select bind_group into v_bind from public.round_slots
    where round_id = p_round and slot_no = p_slot and card_no is null;
  if not found then
    raise exception 'DRAW_CHANGED';
  end if;

  -- 已抽的人不能換隊；同一張卡不能抽兩次
  if exists (
    select 1 from public.round_slots
    where round_id = p_round and card_no is not null
      and (draft_team <> p_teams[slot_no]
        or (v_bind is null and bind_group is null and card_no = p_card))
  ) then
    raise exception 'DRAW_CHANGED';
  end if;

  if exists (
    select 1 from public.round_slots
    where round_id = p_round and bind_group is not null
    group by bind_group
    having count(distinct p_teams[slot_no]) > 1
  ) then
    raise exception 'INVALID_BINDING';
  end if;

  update public.round_slots set draft_team = p_teams[slot_no]
    where round_id = p_round and draft_team <> p_teams[slot_no];

  -- 第一張卡決定三隊各自的字母，抽到才會顯示
  if v_labels = 0 then
    update public.round_teams t set label = x.label
    from (
      select l as label, row_number() over (order by random()) as team
      from unnest(array['A', 'B', 'C']) as l
    ) x
    where t.round_id = p_round and t.draft_team = x.team;
  end if;

  update public.round_slots set card_no = p_card
    where round_id = p_round
      and (slot_no = p_slot or bind_group = v_bind);

  select t.label into v_label from public.round_teams t
    where t.round_id = p_round and t.draft_team = p_teams[p_slot];
  return v_label;
end;
$$;

-- 個人抽要全部的人都抽完才能確認
create or replace function public.confirm_draw(p_round uuid)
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
      where round_id = p_round) <> 3
     or (select count(card_no) from public.round_slots
         where round_id = p_round) not in (0, 18) then
    raise exception 'DRAW_INCOMPLETE';
  end if;
  insert into public.sets (round_id, set_no, home_label, away_label)
    values (p_round, 1, 'A', 'B');
  update public.rounds set status = 'playing' where id = p_round;
end;
$$;

create or replace function public.reset_draw(p_round uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.assert_round_editor(p_round);
  perform 1 from public.rounds
    where id = p_round and status = 'drawing' for update;
  if not found then
    raise exception 'NOT_DRAWING';
  end if;
  update public.round_teams set label = null, card_no = null
    where round_id = p_round;
  update public.round_slots set card_no = null
    where round_id = p_round and card_no is not null;
end;
$$;

revoke execute on function public.draw_slot(uuid, int, int, int[])
  from public, anon, authenticated;
grant execute on function public.draw_slot(uuid, int, int, int[])
  to authenticated;

commit;
