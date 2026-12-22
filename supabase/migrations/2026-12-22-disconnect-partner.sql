-- 배우자 연결 끊기. 이미 schema.sql을 실행한 DB에서 한 번 실행한다. 새 DB는 schema.sql만 실행하면 된다.
begin;

alter table public.household_members add column joined_at timestamptz not null default now();
-- 이미 둘이 연결된 가구는 누가 먼저 들어왔는지 기록이 없어 남편을 먼저로 본다
update public.household_members m set joined_at = h.created_at
  from public.households h where h.id = m.household_id and m.role = 'me';

-- 연결이 끊긴 사람의 비공개 기록. 다음에 가계부를 만들거나 들어갈 때 돌려준다. 앱에서는 직접 읽을 수 없다
create table public.kept_items (
  user_id uuid not null references auth.users on delete cascade,
  kind text not null,
  id text not null,
  data jsonb not null,
  primary key (user_id, kind, id)
);
alter table public.kept_items enable row level security;
revoke all on public.kept_items from anon, authenticated;

-- 보관해 둔 비공개 기록을 새 가계부로 옮긴다. 종목은 남편 자리에서만 볼 수 있어 아내 자리면 계속 보관한다
create function private.restore_kept(p_household uuid, p_role text) returns void
language sql security definer set search_path = '' as $$
  with moved as (
    delete from public.kept_items
      where user_id = (select auth.uid()) and (kind <> 'stock' or p_role = 'me')
      returning kind, id, data
  )
  insert into public.ledger_items (household_id, kind, id, owner, vis, data)
    select p_household, kind, id, p_role, 'private', data from moved
    on conflict do nothing
$$;
revoke all on function private.restore_kept(uuid, text) from public, anon, authenticated;

create or replace function public.create_household(p_role text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if p_role is null or p_role not in ('me', 'wife') then raise exception 'BAD_ROLE'; end if;
  if private.my_household() is not null then raise exception 'ALREADY_MEMBER'; end if;
  insert into public.households default values returning id into v_household;
  insert into public.household_members (household_id, role, user_id) values (v_household, p_role, auth.uid());
  perform private.restore_kept(v_household, p_role);
  return v_household;
end $$;

create or replace function public.join_household(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
  v_role text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if private.my_household() is not null then raise exception 'ALREADY_MEMBER'; end if;
  -- 코드는 한 번만 쓸 수 있다
  delete from public.household_invites
    where code = upper(regexp_replace(p_code, '[^0-9a-zA-Z]', '', 'g')) and expires_at > now()
    returning household_id into v_household;
  if v_household is null then raise exception 'BAD_CODE'; end if;
  select r into v_role from unnest(array['me', 'wife']) r
    where not exists (select 1 from public.household_members m where m.household_id = v_household and m.role = r)
    limit 1;
  if v_role is null then raise exception 'HOUSEHOLD_FULL'; end if;
  insert into public.household_members (household_id, role, user_id) values (v_household, v_role, auth.uid());
  perform private.restore_kept(v_household, v_role);
  return v_household;
end $$;

-- 배우자 연결 끊기. 누가 부르든 나중에 들어온 사람이 나가므로 먼저 만든 사람은 가계부를 잃지 않는다
create function public.disconnect_partner() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid := private.my_household();
  v_user uuid;
  v_role text;
begin
  perform 1 from public.households where id = v_household for update;
  if (select count(*) from public.household_members where household_id = v_household) < 2 then
    raise exception 'NOT_PAIRED';
  end if;
  select user_id, role into v_user, v_role from public.household_members
    where household_id = v_household order by joined_at desc, role desc limit 1;
  -- 비공개 기록은 다음 사람이 같은 자리에 들어와도 볼 수 없게 본인 보관함으로 옮긴다
  with moved as (
    delete from public.ledger_items
      where household_id = v_household and owner = v_role and vis = 'private'
      returning kind, id, data
  )
  insert into public.kept_items (user_id, kind, id, data)
    select v_user, kind, id, data from moved where kind <> 'setting'
    on conflict (user_id, kind, id) do update set data = excluded.data;
  if v_role = 'me' then
    delete from public.ledger_items where household_id = v_household and kind = 'setting' and id = 'stockShare';
  end if;
  delete from public.household_members where user_id = v_user;
end $$;
revoke all on function public.disconnect_partner() from public, anon;
grant execute on function public.disconnect_partner() to authenticated;

commit;
