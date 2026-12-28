-- 刪除已結束的活動，輪次、比分和當日名單會一起刪除。常用球員不受影響。
begin;

create function public.delete_game(p_game uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.lock_game(p_game, 'finished');
  -- 名單位置會參照當日球員，所以先刪輪次。
  delete from public.rounds where game_id = p_game;
  delete from public.games where id = p_game;
end;
$$;

revoke execute on function public.delete_game(uuid)
  from public, anon, authenticated;
grant execute on function public.delete_game(uuid) to authenticated;

commit;
