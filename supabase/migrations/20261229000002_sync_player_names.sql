-- 球員改名或改性別時，過去和進行中的活動一起更新。比分、積分和隊伍不受影響。
begin;

create function public.sync_game_players()
returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  update public.game_players
    set display_name = new.name, gender = new.gender
    where player_id = new.id;
  return null;
end;
$$;

revoke execute on function public.sync_game_players()
  from public, anon, authenticated;

create trigger sync_game_players
  after update of name, gender on public.players
  for each row
  when (old.name is distinct from new.name or old.gender is distinct from new.gender)
  execute function public.sync_game_players();

-- 補正之前已經改過的人
update public.game_players gp
  set display_name = p.name, gender = p.gender
  from public.players p
  where p.id = gp.player_id
    and (gp.display_name <> p.name or gp.gender <> p.gender);

commit;
