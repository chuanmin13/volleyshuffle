-- 修正第一輪無法開始（400）的問題。
-- Supabase 的 API 連線會拒絕沒有 WHERE 的 DELETE，舊版 write_round_slots 用到了這種寫法。
-- 改為直接解析輸入，不再使用暫存表。只取代函式，不影響已有的資料。
begin;

create or replace function public.parse_round_slots(p_slots jsonb)
returns table (slot_no int, draft_team int, player_id uuid, bind_group int)
language sql stable
set search_path = '' as $$
  select x."slotNo", x."draftTeam", x."playerId", x."bindGroup"
  from jsonb_to_recordset(p_slots) as x(
    "slotNo" int, "draftTeam" int, "playerId" uuid, "bindGroup" int
  );
$$;

create or replace function public.write_round_slots(
  p_game uuid, p_group uuid, p_round uuid, p_slots jsonb
)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  if p_slots is null or jsonb_typeof(p_slots) <> 'array'
     or jsonb_array_length(p_slots) <> 18 then
    raise exception 'INVALID_SLOTS';
  end if;

  if (select count(distinct s.slot_no)
      from public.parse_round_slots(p_slots) s
      where s.slot_no between 1 and 18) <> 18
     or exists (
       select 1 from generate_series(1, 3) as team
       where (select count(*) from public.parse_round_slots(p_slots) s
              where s.draft_team = team) <> 6
     )
     or (select count(s.player_id) = 0
           or count(s.player_id) <> count(distinct s.player_id)
         from public.parse_round_slots(p_slots) s) then
    raise exception 'INVALID_SLOTS';
  end if;

  if exists (
    select 1 from public.parse_round_slots(p_slots) s
    where s.player_id is not null and not exists (
      select 1 from public.players p
      where p.id = s.player_id and p.group_id = p_group
    )
  ) then
    raise exception 'PLAYER_NOT_IN_GROUP';
  end if;

  if exists (
    select 1 from public.parse_round_slots(p_slots) s
    where s.bind_group is not null
    group by s.bind_group
    having count(*) not between 2 and 6
      or count(distinct s.draft_team) > 1
      or count(s.player_id) <> count(*)
  ) then
    raise exception 'INVALID_BINDING';
  end if;

  insert into public.game_players (game_id, player_id, display_name, gender)
    select p_game, p.id, p.name, p.gender
    from public.parse_round_slots(p_slots) s
    join public.players p on p.id = s.player_id
    on conflict (game_id, player_id) do nothing;

  insert into public.round_slots
    (round_id, slot_no, draft_team, game_player_id, bind_group)
    select p_round, s.slot_no, s.draft_team, gp.id, s.bind_group
    from public.parse_round_slots(p_slots) s
    left join public.game_players gp
      on gp.game_id = p_game and gp.player_id = s.player_id;
end;
$$;

-- 兩個都只供內部使用
revoke execute on function
  public.parse_round_slots(jsonb),
  public.write_round_slots(uuid, uuid, uuid, jsonb)
from public, anon, authenticated;

commit;
