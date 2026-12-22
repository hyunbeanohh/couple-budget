-- 똔똔 가계부 DB. Supabase SQL Editor에서 새 프로젝트에 한 번 실행한다.
-- 규칙: 같은 가구의 공동(shared) 항목이거나 내 항목일 때만 읽고 쓸 수 있다.
begin;

create schema if not exists private;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households on delete cascade,
  -- 앱에서 쓰는 역할 이름과 같다. me = 남편, wife = 아내
  role text not null check (role in ('me', 'wife')),
  -- 한 사람은 가구 하나에만 속한다
  user_id uuid not null unique references auth.users on delete cascade,
  primary key (household_id, role)
);

create table public.household_invites (
  household_id uuid primary key references public.households on delete cascade,
  code text not null unique,
  expires_at timestamptz not null
);

create table public.ledger_items (
  household_id uuid not null references public.households on delete cascade,
  kind text not null check (kind in ('income', 'fixed', 'tx', 'goal', 'asset', 'stock', 'setting')),
  id text not null check (length(id) between 1 and 64),
  owner text not null check (owner in ('me', 'wife', 'joint')),
  vis text not null check (vis in ('shared', 'private')),
  data jsonb not null check (jsonb_typeof(data) = 'object' and length(data::text) <= 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (household_id, kind, id),
  check (vis = 'shared' or owner <> 'joint'),
  -- 종목 상세는 언제나 남편만 본다. 공개할 때는 합계만 setting에 저장한다
  check (kind <> 'stock' or (vis = 'private' and owner = 'me'))
);

create function private.my_household() returns uuid
language sql stable security definer set search_path = '' as $$
  select household_id from public.household_members where user_id = (select auth.uid())
$$;

create function private.my_role() returns text
language sql stable security definer set search_path = '' as $$
  select role from public.household_members where user_id = (select auth.uid())
$$;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger ledger_items_touch before update on public.ledger_items
  for each row execute function private.touch_updated_at();

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.ledger_items enable row level security;

create policy members_read on public.household_members for select to authenticated
  using (household_id = (select private.my_household()));

create policy items_access on public.ledger_items for all to authenticated
  using (
    household_id = (select private.my_household())
    and (vis = 'shared' or owner = (select private.my_role()))
  )
  with check (
    household_id = (select private.my_household())
    and (vis = 'shared' or owner = (select private.my_role()))
  );

-- 가구 만들기, 초대, 참여는 아래 함수로만 할 수 있다
create function public.create_household(p_role text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  if p_role is null or p_role not in ('me', 'wife') then raise exception 'BAD_ROLE'; end if;
  if private.my_household() is not null then raise exception 'ALREADY_MEMBER'; end if;
  insert into public.households default values returning id into v_household;
  insert into public.household_members (household_id, role, user_id) values (v_household, p_role, auth.uid());
  return v_household;
end $$;

create function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_household uuid := private.my_household();
  v_code text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
begin
  if v_household is null then raise exception 'NO_HOUSEHOLD'; end if;
  if (select count(*) from public.household_members where household_id = v_household) >= 2 then
    raise exception 'HOUSEHOLD_FULL';
  end if;
  insert into public.household_invites (household_id, code, expires_at)
    values (v_household, v_code, now() + interval '1 day')
    on conflict (household_id) do update set code = excluded.code, expires_at = excluded.expires_at;
  return v_code;
end $$;

create function public.join_household(p_code text) returns uuid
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
  return v_household;
end $$;

-- 로그인하지 않은 사람은 아무것도 못 한다
revoke all on public.households, public.household_members, public.household_invites, public.ledger_items from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.household_members to authenticated;
grant select, insert, update, delete on public.ledger_items to authenticated;

revoke all on function public.create_household(text), public.create_invite(), public.join_household(text) from public, anon;
grant execute on function public.create_household(text), public.create_invite(), public.join_household(text) to authenticated;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon;
grant execute on function private.my_household(), private.my_role() to authenticated;

commit;
