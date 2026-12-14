-- LOCKIN initial schema
-- PostgreSQL / Supabase migration.
-- Every user-owned table has an owner column and Row Level Security.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  timezone text not null default 'UTC',
  date_format text not null default 'MMM d, yyyy'
    check (date_format in ('MMM d, yyyy', 'MMM d', 'd MMM yyyy', 'yyyy-MM-dd', 'MM/dd/yyyy', 'dd/MM/yyyy')),
  week_start smallint not null default 1 check (week_start in (0, 1)),
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  modules jsonb not null default '{"meals": false, "study": true, "habits": true, "career": true, "aiInsights": false}'::jsonb,
  reminder_enabled boolean not null default false,
  reminder_time time,
  onboarded boolean not null default false,
  ai_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Daily log + reflection
-- ---------------------------------------------------------------------------
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  checkin_status text not null default 'partial' check (checkin_status in ('partial', 'complete')),
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_logs_user_date_key unique (user_id, log_date),
  constraint daily_logs_complete_has_timestamp check (
    checkin_status <> 'complete' or completed_at is not null
  )
);
create index if not exists daily_logs_user_date_idx on public.daily_logs (user_id, log_date desc);

create table if not exists public.daily_reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  rating smallint check (rating between 1 and 5),
  win text,
  mistake text,
  improvement text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_reflections_user_date_key unique (user_id, log_date)
);
create index if not exists daily_reflections_user_date_idx on public.daily_reflections (user_id, log_date desc);

-- ---------------------------------------------------------------------------
-- Nutrition + optional meals
-- ---------------------------------------------------------------------------
create table if not exists public.nutrition_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  calories numeric(8, 1) check (calories is null or calories >= 0),
  protein_g numeric(7, 1) check (protein_g is null or protein_g >= 0),
  carbs_g numeric(7, 1) check (carbs_g is null or carbs_g >= 0),
  fat_g numeric(7, 1) check (fat_g is null or fat_g >= 0),
  fiber_g numeric(7, 1) check (fiber_g is null or fiber_g >= 0),
  notes text,
  source text not null default 'manual' check (source in ('manual', 'meals')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nutrition_entries_user_date_key unique (user_id, log_date)
);
create index if not exists nutrition_entries_user_date_idx on public.nutrition_entries (user_id, log_date desc);

create table if not exists public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  meal_type text not null check (meal_type in ('breakfast', 'lunch', 'dinner', 'snack')),
  name text not null check (length(trim(name)) > 0),
  quantity text,
  calories numeric(8, 1) check (calories is null or calories >= 0),
  protein_g numeric(7, 1) check (protein_g is null or protein_g >= 0),
  carbs_g numeric(7, 1) check (carbs_g is null or carbs_g >= 0),
  fat_g numeric(7, 1) check (fat_g is null or fat_g >= 0),
  fiber_g numeric(7, 1) check (fiber_g is null or fiber_g >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meals_user_date_idx on public.meals (user_id, log_date desc);

-- ---------------------------------------------------------------------------
-- Water: one daily total plus an optional event history
-- ---------------------------------------------------------------------------
create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  total_ml integer not null default 0 check (total_ml >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint water_logs_user_date_key unique (user_id, log_date)
);
create index if not exists water_logs_user_date_idx on public.water_logs (user_id, log_date desc);

create table if not exists public.water_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  amount_ml integer not null,
  result_ml integer not null check (result_ml >= 0),
  kind text not null check (kind in ('add', 'set')),
  created_at timestamptz not null default now()
);
create index if not exists water_events_user_date_idx on public.water_events (user_id, log_date, created_at desc);

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------
create table if not exists public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  title text not null check (length(trim(title)) > 0),
  description text,
  category text not null default 'other'
    check (category in ('study', 'fitness', 'nutrition', 'personal', 'career', 'projects', 'other')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  completed boolean not null default false,
  position integer not null default 0,
  due_at timestamptz,
  reminder_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists daily_tasks_user_date_idx on public.daily_tasks (user_id, log_date, position);
create index if not exists daily_tasks_user_completed_idx on public.daily_tasks (user_id, completed);

create table if not exists public.reusable_task_templates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text,
  category text not null default 'other'
    check (category in ('study', 'fitness', 'nutrition', 'personal', 'career', 'projects', 'other')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  position integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reusable_task_templates_user_idx on public.reusable_task_templates (user_id, position);

-- ---------------------------------------------------------------------------
-- Habits
-- ---------------------------------------------------------------------------
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text,
  color text not null default '#C5F467' check (color ~ '^#[0-9a-fA-F]{6}$'),
  schedule_days smallint[] not null default '{0,1,2,3,4,5,6}'::smallint[]
    check (cardinality(schedule_days) between 1 and 7 and schedule_days <@ '{0,1,2,3,4,5,6}'::smallint[]),
  target_per_week smallint check (target_per_week between 1 and 7),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint habits_id_user_key unique (id, user_id)
);
create index if not exists habits_user_active_idx on public.habits (user_id, active);

create table if not exists public.habit_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null,
  log_date date not null,
  completed boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint habit_completions_habit_date_key unique (habit_id, log_date),
  constraint habit_completions_habit_owner_fk foreign key (habit_id, user_id)
    references public.habits (id, user_id) on delete cascade
);
create index if not exists habit_completions_user_date_idx on public.habit_completions (user_id, log_date desc);

-- ---------------------------------------------------------------------------
-- Study and focus
-- ---------------------------------------------------------------------------
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  subject text not null check (length(trim(subject)) > 0),
  topic text,
  minutes integer not null check (minutes > 0 and minutes <= 1440),
  planned_minutes integer check (planned_minutes is null or planned_minutes >= 0),
  distractions text,
  notes text,
  source text not null default 'manual' check (source in ('manual', 'timer')),
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists study_sessions_user_date_idx on public.study_sessions (user_id, log_date desc);
create index if not exists study_sessions_user_subject_idx on public.study_sessions (user_id, subject);

create table if not exists public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  log_date date not null,
  subject text not null check (length(trim(subject)) > 0),
  topic text,
  planned_minutes integer not null check (planned_minutes between 1 and 240),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  paused_at timestamptz,
  accumulated_seconds integer not null default 0 check (accumulated_seconds >= 0),
  status text not null default 'running' check (status in ('running', 'paused', 'finished', 'abandoned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists focus_sessions_user_date_idx on public.focus_sessions (user_id, log_date desc);
create unique index if not exists focus_sessions_one_active_idx
  on public.focus_sessions (user_id) where status in ('running', 'paused');

-- ---------------------------------------------------------------------------
-- Career and skills
-- ---------------------------------------------------------------------------
create table if not exists public.career_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  category text,
  status text not null default 'planned' check (status in ('planned', 'in_progress', 'completed', 'paused')),
  target_date date,
  progress smallint not null default 0 check (progress between 0 and 100),
  notes text,
  resource_url text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint career_goals_id_user_key unique (id, user_id)
);
create index if not exists career_goals_user_status_idx on public.career_goals (user_id, status);

create table if not exists public.career_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  goal_id uuid not null,
  title text not null check (length(trim(title)) > 0),
  due_date date,
  completed boolean not null default false,
  completed_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  constraint career_milestones_goal_owner_fk foreign key (goal_id, user_id)
    references public.career_goals (id, user_id) on delete cascade
);
create index if not exists career_milestones_user_goal_idx on public.career_milestones (user_id, goal_id, position);

-- ---------------------------------------------------------------------------
-- Historical targets
-- ---------------------------------------------------------------------------
create table if not exists public.target_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  effective_from date not null,
  calories numeric(8, 1) check (calories is null or calories >= 0),
  protein_g numeric(7, 1) check (protein_g is null or protein_g >= 0),
  carbs_g numeric(7, 1) check (carbs_g is null or carbs_g >= 0),
  fat_g numeric(7, 1) check (fat_g is null or fat_g >= 0),
  fiber_g numeric(7, 1) check (fiber_g is null or fiber_g >= 0),
  water_ml integer check (water_ml is null or water_ml >= 0),
  study_minutes integer check (study_minutes is null or study_minutes >= 0),
  created_at timestamptz not null default now(),
  constraint target_history_user_effective_key unique (user_id, effective_from)
);
create index if not exists target_history_user_effective_idx on public.target_history (user_id, effective_from desc);

-- ---------------------------------------------------------------------------
-- Monthly recaps
-- ---------------------------------------------------------------------------
create table if not exists public.monthly_recaps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null check (date_trunc('month', month) = month),
  stats jsonb not null default '{}'::jsonb,
  narrative jsonb not null default '{}'::jsonb,
  reflection_answers jsonb not null default '{}'::jsonb,
  ai_generated boolean not null default false,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint monthly_recaps_user_month_key unique (user_id, month)
);
create index if not exists monthly_recaps_user_month_idx on public.monthly_recaps (user_id, month desc);

create table if not exists public.monthly_recap_revisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null check (date_trunc('month', month) = month),
  stats jsonb not null,
  narrative jsonb not null,
  reflection_answers jsonb not null default '{}'::jsonb,
  generated_at timestamptz not null,
  archived_at timestamptz not null default now()
);
create index if not exists monthly_recap_revisions_user_month_idx
  on public.monthly_recap_revisions (user_id, month desc, archived_at desc);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'daily_logs', 'daily_reflections', 'nutrition_entries', 'meals',
    'water_logs', 'daily_tasks', 'habits', 'habit_completions', 'focus_sessions',
    'career_goals', 'monthly_recaps'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()',
      t
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- New-user profile trigger
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, timezone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'timezone', ''), 'UTC')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Water RPCs (transactional)
-- ---------------------------------------------------------------------------
create or replace function public.add_water(p_log_date date, p_amount_ml integer)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_total integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_amount_ml is null or p_amount_ml <= 0 or p_amount_ml > 20000 then
    raise exception 'Invalid water amount';
  end if;

  insert into public.water_logs (user_id, log_date, total_ml)
  values (v_uid, p_log_date, p_amount_ml)
  on conflict (user_id, log_date)
  do update set total_ml = public.water_logs.total_ml + excluded.total_ml, updated_at = now()
  returning total_ml into v_total;

  insert into public.water_events (user_id, log_date, amount_ml, result_ml, kind)
  values (v_uid, p_log_date, p_amount_ml, v_total, 'add');

  return v_total;
end;
$$;

create or replace function public.set_water(p_log_date date, p_total_ml integer)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old integer;
  v_total integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_total_ml is null or p_total_ml < 0 or p_total_ml > 30000 then
    raise exception 'Invalid water total';
  end if;

  select total_ml into v_old from public.water_logs
    where user_id = v_uid and log_date = p_log_date;
  v_old := coalesce(v_old, 0);

  insert into public.water_logs (user_id, log_date, total_ml)
  values (v_uid, p_log_date, p_total_ml)
  on conflict (user_id, log_date)
  do update set total_ml = excluded.total_ml, updated_at = now()
  returning total_ml into v_total;

  if v_old <> p_total_ml then
    insert into public.water_events (user_id, log_date, amount_ml, result_ml, kind)
    values (v_uid, p_log_date, p_total_ml - v_old, v_total, 'set');
  end if;

  return v_total;
end;
$$;

create or replace function public.undo_water(p_log_date date)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_event public.water_events%rowtype;
  v_total integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select * into v_event from public.water_events
    where user_id = v_uid and log_date = p_log_date
    order by created_at desc, id desc
    limit 1;

  if not found then
    select total_ml into v_total from public.water_logs
      where user_id = v_uid and log_date = p_log_date;
    return coalesce(v_total, 0);
  end if;

  delete from public.water_events where id = v_event.id and user_id = v_uid;

  update public.water_logs
    set total_ml = greatest(0, total_ml - v_event.amount_ml), updated_at = now()
    where user_id = v_uid and log_date = p_log_date
    returning total_ml into v_total;

  return coalesce(v_total, 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Transactional daily check-in RPC
-- ---------------------------------------------------------------------------
create or replace function public.save_checkin(
  p_log_date date,
  p_complete boolean,
  p_use_reflection boolean,
  p_rating integer,
  p_win text,
  p_mistake text,
  p_improvement text,
  p_notes text,
  p_update_nutrition boolean,
  p_calories numeric,
  p_protein numeric,
  p_carbs numeric,
  p_fat numeric,
  p_fiber numeric,
  p_update_water boolean,
  p_water_ml integer
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old_water integer;
  v_water integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  insert into public.daily_logs (user_id, log_date, checkin_status, completed_at, notes)
  values (
    v_uid,
    p_log_date,
    case when p_complete then 'complete' else 'partial' end,
    case when p_complete then now() else null end,
    p_notes
  )
  on conflict (user_id, log_date) do update set
    checkin_status = case
      when excluded.checkin_status = 'complete' then 'complete'
      else public.daily_logs.checkin_status
    end,
    completed_at = case
      when excluded.checkin_status = 'complete' then coalesce(public.daily_logs.completed_at, now())
      else public.daily_logs.completed_at
    end,
    notes = case when p_use_reflection then excluded.notes else public.daily_logs.notes end,
    updated_at = now();

  if p_use_reflection then
    insert into public.daily_reflections (user_id, log_date, rating, win, mistake, improvement)
    values (v_uid, p_log_date, p_rating, p_win, p_mistake, p_improvement)
    on conflict (user_id, log_date) do update set
      rating = excluded.rating,
      win = excluded.win,
      mistake = excluded.mistake,
      improvement = excluded.improvement,
      updated_at = now();
  end if;

  if p_update_nutrition and (
    p_calories is not null or p_protein is not null or p_carbs is not null or
    p_fat is not null or p_fiber is not null
  ) then
    insert into public.nutrition_entries (
      user_id, log_date, calories, protein_g, carbs_g, fat_g, fiber_g, source
    )
    values (v_uid, p_log_date, p_calories, p_protein, p_carbs, p_fat, p_fiber, 'manual')
    on conflict (user_id, log_date) do update set
      calories = excluded.calories,
      protein_g = excluded.protein_g,
      carbs_g = excluded.carbs_g,
      fat_g = excluded.fat_g,
      fiber_g = excluded.fiber_g,
      source = 'manual',
      updated_at = now();
  end if;

  if p_update_water and p_water_ml is not null then
    select total_ml into v_old_water from public.water_logs
      where user_id = v_uid and log_date = p_log_date;
    v_old_water := coalesce(v_old_water, 0);

    insert into public.water_logs (user_id, log_date, total_ml)
    values (v_uid, p_log_date, p_water_ml)
    on conflict (user_id, log_date) do update set
      total_ml = excluded.total_ml,
      updated_at = now()
    returning total_ml into v_water;

    if v_old_water <> p_water_ml then
      insert into public.water_events (user_id, log_date, amount_ml, result_ml, kind)
      values (v_uid, p_log_date, p_water_ml - v_old_water, v_water, 'set');
    end if;
  end if;

  return jsonb_build_object(
    'log_date', p_log_date,
    'complete', p_complete
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Reorder tasks atomically
-- ---------------------------------------------------------------------------
create or replace function public.reorder_tasks(p_log_date date, p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  i integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  for i in 1 .. coalesce(array_length(p_ids, 1), 0) loop
    update public.daily_tasks
      set position = i - 1, updated_at = now()
      where id = p_ids[i] and user_id = v_uid and log_date = p_log_date;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.daily_logs enable row level security;
alter table public.daily_reflections enable row level security;
alter table public.nutrition_entries enable row level security;
alter table public.meals enable row level security;
alter table public.water_logs enable row level security;
alter table public.water_events enable row level security;
alter table public.daily_tasks enable row level security;
alter table public.reusable_task_templates enable row level security;
alter table public.habits enable row level security;
alter table public.habit_completions enable row level security;
alter table public.study_sessions enable row level security;
alter table public.focus_sessions enable row level security;
alter table public.career_goals enable row level security;
alter table public.career_milestones enable row level security;
alter table public.target_history enable row level security;
alter table public.monthly_recaps enable row level security;
alter table public.monthly_recap_revisions enable row level security;

drop policy if exists profiles_owner_select on public.profiles;
create policy profiles_owner_select on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists profiles_owner_insert on public.profiles;
create policy profiles_owner_insert on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists profiles_owner_update on public.profiles;
create policy profiles_owner_update on public.profiles
  for update to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

do $$
declare
  t text;
begin
  foreach t in array array[
    'daily_logs', 'daily_reflections', 'nutrition_entries', 'meals', 'water_logs',
    'water_events', 'daily_tasks', 'reusable_task_templates', 'habits',
    'habit_completions', 'study_sessions', 'focus_sessions', 'career_goals',
    'career_milestones', 'target_history', 'monthly_recaps', 'monthly_recap_revisions'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', t || '_owner_all', t);
    execute format(
      'create policy %I on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      t || '_owner_all', t
    );
  end loop;
end;
$$;

-- Least privilege: anonymous visitors cannot read or write tables directly.
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage on schema public to authenticated;

grant execute on function public.add_water(date, integer) to authenticated;
grant execute on function public.set_water(date, integer) to authenticated;
grant execute on function public.undo_water(date) to authenticated;
grant execute on function public.save_checkin(date, boolean, boolean, integer, text, text, text, text, boolean, numeric, numeric, numeric, numeric, numeric, boolean, integer) to authenticated;
grant execute on function public.reorder_tasks(date, uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Account deletion (self only; cascades to every owned record via auth.users)
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
