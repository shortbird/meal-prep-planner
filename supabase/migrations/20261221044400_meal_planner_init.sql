-- Meal prep planner: households share one set of documents (recipes, plan, foods, chat, prep, checks).
-- Applied to the lu-7f3k project on 2026-12-21. All objects are prefixed mp_ so they stay apart from that project's own tables.
create table public.mp_households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our kitchen',
  invite_code text not null unique default substr(replace(gen_random_uuid()::text,'-',''),1,10),
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.mp_members (
  household_id uuid not null references public.mp_households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create unique index mp_members_one_household on public.mp_members(user_id);
create table public.mp_docs (
  household_id uuid not null references public.mp_households(id) on delete cascade,
  id text not null check (length(id) between 1 and 80),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (household_id, id)
);

alter table public.mp_households enable row level security;
alter table public.mp_members enable row level security;
alter table public.mp_docs enable row level security;

create function public.mp_is_member(h uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.mp_members where household_id = h and user_id = (select auth.uid()))
$$;
revoke all on function public.mp_is_member(uuid) from public, anon;
grant execute on function public.mp_is_member(uuid) to authenticated;

create policy mp_households_read on public.mp_households for select to authenticated using (public.mp_is_member(id));
create policy mp_households_rename on public.mp_households for update to authenticated using (public.mp_is_member(id)) with check (public.mp_is_member(id));
create policy mp_members_read on public.mp_members for select to authenticated using (public.mp_is_member(household_id));
create policy mp_members_leave on public.mp_members for delete to authenticated using (user_id = (select auth.uid()));
create policy mp_docs_read on public.mp_docs for select to authenticated using (public.mp_is_member(household_id));
create policy mp_docs_insert on public.mp_docs for insert to authenticated with check (public.mp_is_member(household_id));
create policy mp_docs_update on public.mp_docs for update to authenticated using (public.mp_is_member(household_id)) with check (public.mp_is_member(household_id));
create policy mp_docs_delete on public.mp_docs for delete to authenticated using (public.mp_is_member(household_id));

create function public.mp_touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); new.updated_by = auth.uid(); return new; end $$;
create trigger mp_docs_touch before update on public.mp_docs for each row execute function public.mp_touch();

create function public.mp_create_household(p_name text default 'Our kitchen') returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from public.mp_members where user_id = auth.uid()) then raise exception 'already in a household'; end if;
  insert into public.mp_households(name, created_by) values (coalesce(nullif(trim(p_name),''),'Our kitchen'), auth.uid()) returning id into h;
  insert into public.mp_members(household_id, user_id) values (h, auth.uid());
  return h;
end $$;

create function public.mp_join_household(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select id into h from public.mp_households where invite_code = lower(trim(p_code));
  if h is null then raise exception 'invite code not found'; end if;
  if exists (select 1 from public.mp_members where user_id = auth.uid()) then raise exception 'already in a household'; end if;
  insert into public.mp_members(household_id, user_id) values (h, auth.uid());
  return h;
end $$;

revoke all on function public.mp_create_household(text) from public, anon;
revoke all on function public.mp_join_household(text) from public, anon;
grant execute on function public.mp_create_household(text) to authenticated;
grant execute on function public.mp_join_household(text) to authenticated;

alter publication supabase_realtime add table public.mp_docs;
