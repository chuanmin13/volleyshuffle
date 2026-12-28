-- 重抽：確認隊伍之前，清掉這一輪已抽到的 A/B/C。名單不變。
begin;

create function public.reset_draw(p_round uuid)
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
end;
$$;

revoke execute on function public.reset_draw(uuid)
  from public, anon, authenticated;
grant execute on function public.reset_draw(uuid) to authenticated;

commit;
