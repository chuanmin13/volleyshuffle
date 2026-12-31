-- p_teams 必須是一維、從 1 開始的陣列，其餘和 20261229000001 相同。
-- Postgres 接受 '[10:27]={...}' 這種寫法，用 slot_no 取值會得到 null，
-- 每隊人數和綁定的檢查就會被略過。
begin;

create or replace function public.draw_slot(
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
     or array_ndims(p_teams) <> 1
     or array_lower(p_teams, 1) <> 1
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

commit;
