-- 副主揪：用邀請連結加入。連結 7 天內有效，只能使用一次。
-- 每個場同時只有一個有效連結，產生新的會讓舊的失效。
begin;

create table public.group_invites (
  group_id uuid primary key references public.groups on delete cascade,
  token text not null unique,
  expires_at timestamptz not null
);

-- 沒有任何 policy，前端不能直接讀寫，只能透過下面的函式。
alter table public.group_invites enable row level security;
revoke all on public.group_invites from anon, authenticated;

create function public.assert_group_owner(p_group uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  if not exists (
    select 1 from public.group_members
    where group_id = p_group and user_id = (select auth.uid()) and role = 'owner'
  ) then
    raise exception 'OWNER_ONLY';
  end if;
end;
$$;

-- 管理成員名單。email 只有擁有者看得到，用來分辨同名的人。
create function public.list_members(p_group uuid)
returns table (user_id uuid, role text, name text, email text)
language plpgsql stable security definer
set search_path = '' as $$
#variable_conflict use_column
declare
  v_is_owner boolean;
begin
  if not public.is_group_member(p_group) then
    raise exception 'NOT_ALLOWED';
  end if;
  select m.role = 'owner' into v_is_owner from public.group_members m
    where m.group_id = p_group and m.user_id = (select auth.uid());
  return query
    select m.user_id, m.role,
      coalesce(u.raw_user_meta_data ->> 'full_name', '未命名'),
      case when v_is_owner then u.email::text end
    from public.group_members m
    join auth.users u on u.id = m.user_id
    where m.group_id = p_group
    order by m.role = 'owner' desc, 3;
end;
$$;

create function public.create_invite(p_group uuid)
returns text language plpgsql security definer
set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text, '-', '');
begin
  perform public.assert_group_owner(p_group);
  insert into public.group_invites (group_id, token, expires_at)
    values (p_group, v_token, now() + interval '7 days')
    on conflict (group_id) do update
      set token = excluded.token, expires_at = excluded.expires_at;
  return v_token;
end;
$$;

-- 接受前先顯示是哪個場。連結無效時沒有資料。
create function public.get_invite(p_token text)
returns table (group_name text, slug text, is_member boolean)
language sql stable security definer
set search_path = '' as $$
  select g.name, g.slug, public.is_group_member(g.id)
  from public.group_invites i
  join public.groups g on g.id = i.group_id
  where i.token = p_token and i.expires_at > now();
$$;

create function public.accept_invite(p_token text)
returns text language plpgsql security definer
set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_group uuid;
  v_slug text;
begin
  -- 鎖定這筆邀請，兩個人同時接受時只有一個會成功。
  select group_id into v_group from public.group_invites
    where token = p_token and expires_at > now() for update;
  if v_group is null or v_user is null then
    raise exception 'INVITE_INVALID';
  end if;
  -- 已經是成員就不用掉連結
  if not public.is_group_member(v_group) then
    insert into public.group_members (group_id, user_id, role)
      values (v_group, v_user, 'editor');
    delete from public.group_invites where group_id = v_group;
  end if;
  select slug into v_slug from public.groups where id = v_group;
  return v_slug;
end;
$$;

-- 擁有者可以移除副主揪，副主揪可以自己離開。擁有者不能被移除。
create function public.remove_editor(p_group uuid, p_user uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  if p_user is distinct from (select auth.uid()) then
    perform public.assert_group_owner(p_group);
  end if;
  delete from public.group_members
    where group_id = p_group and user_id = p_user and role = 'editor';
end;
$$;

-- 刪除活動無法復原，改為只有擁有者可以做。
create or replace function public.delete_game(p_game uuid)
returns void language plpgsql security definer
set search_path = '' as $$
begin
  perform public.assert_group_owner(public.lock_game(p_game, 'finished'));
  -- 名單位置會參照當日球員，所以先刪輪次。
  delete from public.rounds where game_id = p_game;
  delete from public.games where id = p_game;
end;
$$;

revoke execute on function
  public.assert_group_owner(uuid),
  public.list_members(uuid),
  public.create_invite(uuid),
  public.get_invite(text),
  public.accept_invite(text),
  public.remove_editor(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.list_members(uuid),
  public.create_invite(uuid),
  public.get_invite(text),
  public.accept_invite(text),
  public.remove_editor(uuid, uuid)
to authenticated;

commit;
