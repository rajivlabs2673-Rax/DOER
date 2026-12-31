-- DOER 2: goals, plan, focus log, gym and run, proof marks, Fresh start.
-- All additive. Same rules as tasks: own rows only, newest edit wins, soft deletes.

create or replace function public.row_guard()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then
      return null;
    end if;
    new.user_id := old.user_id;
    new.id := old.id;
  end if;
  new.synced_at := now();
  return new;
end $function$;

alter table public.tasks
  add column if not exists source text not null default 'me' check (source in ('me', 'claude')),
  add column if not exists goal_id text check (goal_id is null or char_length(goal_id) <= 64),
  add column if not exists plan_item_id text check (plan_item_id is null or char_length(plan_item_id) <= 64),
  add column if not exists push_count integer not null default 0 check (push_count between 0 and 1000),
  add column if not exists minutes integer not null default 0 check (minutes between 0 and 100000);

create table if not exists public.goals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  title text not null check (char_length(title) between 1 and 120),
  area text not null default 'study' check (area in ('study', 'body', 'mind', 'startup', 'money', 'people', 'future')),
  target text not null default '' check (char_length(target) <= 300),
  deadline date,
  is_main boolean not null default false,
  paused boolean not null default false,
  why text not null default '' check (char_length(why) <= 500),
  position integer not null default 0,
  created_at bigint not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.plan_items (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  goal_id text not null check (char_length(goal_id) between 1 and 64),
  position integer not null default 0,
  text text not null check (char_length(text) between 1 and 200),
  done_when text not null default '' check (char_length(done_when) <= 300),
  phase text not null default '' check (char_length(phase) <= 80),
  due_date date,
  daily boolean not null default false,
  done boolean not null default false,
  done_at bigint,
  source text not null default 'claude' check (source in ('me', 'claude')),
  created_at bigint not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.focus_sessions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  task_id text check (task_id is null or char_length(task_id) <= 64),
  goal_id text check (goal_id is null or char_length(goal_id) <= 64),
  label text not null default '' check (char_length(label) <= 200),
  day date not null,
  started_at bigint not null,
  ended_at bigint not null,
  minutes integer not null check (minutes between 0 and 1440),
  finished boolean not null default false,
  updated_at bigint not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.habit_logs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  kind text not null check (kind in ('gym', 'run')),
  day date not null,
  minutes integer not null default 0 check (minutes between 0 and 600),
  note text not null default '' check (char_length(note) <= 200),
  updated_at bigint not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.proof (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  goal_id text check (goal_id is null or char_length(goal_id) <= 64),
  subject text not null check (char_length(subject) between 1 and 60),
  paper text not null default '' check (char_length(paper) <= 120),
  marks numeric not null check (marks >= 0),
  out_of numeric not null check (out_of > 0 and out_of >= marks),
  timed boolean not null default true,
  day date not null,
  updated_at bigint not null,
  deleted boolean not null default false,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['goals', 'plan_items', 'focus_sessions', 'habit_logs', 'proof'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create index if not exists %I on public.%I (user_id, synced_at)', t || '_synced', t);
    execute format('drop trigger if exists %I on public.%I', t || '_guard', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.row_guard()', t || '_guard', t);
    execute format('drop policy if exists %I on public.%I', 'read own ' || t, t);
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', 'read own ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'add own ' || t, t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', 'add own ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'change own ' || t, t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', 'change own ' || t, t);
  end loop;
end $$;

-- Live updates in the app when Claude changes the plan from chat.
do $$
declare t text;
begin
  foreach t in array array['goals', 'plan_items', 'tasks'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Fresh start: clears the caller's past activity everywhere, as soft deletes with a new edit time,
-- so the browser extension drops the same to-dos on its next sync. Goals and the plan stay.
create or replace function public.fresh_start()
returns void
language plpgsql
security invoker
set search_path to ''
as $function$
declare
  me uuid := auth.uid();
  now_ms bigint := (extract(epoch from clock_timestamp()) * 1000)::bigint;
begin
  if me is null then
    raise exception 'not_signed_in';
  end if;
  update public.tasks
     set deleted = true, text = 'deleted', note = '', steps = '[]'::jsonb, must = false,
         done = false, done_at = null, push_count = 0, minutes = 0, updated_at = greatest(updated_at + 1, now_ms)
   where user_id = me;
  update public.day_plans
     set wont = '[]'::jsonb, score = null, updated_at = greatest(updated_at + 1, now_ms)
   where user_id = me;
  update public.focus_sessions set deleted = true, label = '', updated_at = greatest(updated_at + 1, now_ms) where user_id = me;
  update public.habit_logs set deleted = true, note = '', updated_at = greatest(updated_at + 1, now_ms) where user_id = me;
  update public.proof set deleted = true, updated_at = greatest(updated_at + 1, now_ms) where user_id = me;
  update public.plan_items set done = false, done_at = null, updated_at = greatest(updated_at + 1, now_ms)
   where user_id = me and daily;
end $function$;

revoke all on function public.fresh_start() from public, anon;
grant execute on function public.fresh_start() to authenticated;
