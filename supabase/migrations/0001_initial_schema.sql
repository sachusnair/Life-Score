-- ════════════════════════════════════════════════════════════════════════
-- LifeScore — initial schema
-- Run in the Supabase SQL editor (safe to re-run; fully idempotent).
-- Historical data is never deleted: user-facing flows only insert/update.
--
-- NOTE on storage: in newer Supabase projects the SQL editor cannot create
-- policies on storage.objects (owned by supabase_storage_admin). The storage
-- section below tries, and if not permitted it is skipped with a NOTICE —
-- in that case create the buckets/policies in Dashboard → Storage (steps in
-- the README). Everything else in this script works regardless.
-- ════════════════════════════════════════════════════════════════════════

create extension if not exists "uuid-ossp";

-- ── Enums ────────────────────────────────────────────────────────────────
do $$ begin
  create type fitness_goal as enum ('lose_weight', 'maintain', 'gain_muscle', 'improve_health', 'improve_endurance');
exception when duplicate_object then null; end $$;

do $$ begin
  create type activity_level as enum ('sedentary', 'light', 'moderate', 'active', 'very_active');
exception when duplicate_object then null; end $$;

do $$ begin
  create type gender_type as enum ('male', 'female', 'other', 'prefer_not_to_say');
exception when duplicate_object then null; end $$;

do $$ begin
  create type meal_type as enum ('breakfast', 'lunch', 'dinner', 'snack');
exception when duplicate_object then null; end $$;

do $$ begin
  create type goal_metric as enum ('weight', 'body_fat', 'muscle', 'calories', 'protein', 'water', 'steps', 'workout_frequency', 'sleep');
exception when duplicate_object then null; end $$;

do $$ begin
  create type app_role as enum ('user', 'admin');
exception when duplicate_object then null; end $$;

-- ── Profiles (1:1 with auth.users) ───────────────────────────────────────
create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  email text not null,
  age int check (age between 10 and 120),
  gender gender_type,
  height_cm numeric(5, 1) check (height_cm between 50 and 300),
  current_weight_kg numeric(5, 1) check (current_weight_kg between 20 and 500),
  target_weight_kg numeric(5, 1) check (target_weight_kg between 20 and 500),
  fitness_goal fitness_goal default 'improve_health',
  activity_level activity_level default 'moderate',
  avatar_url text,
  role app_role not null default 'user',
  daily_calorie_goal int default 2000,
  daily_protein_goal int default 120,
  daily_water_goal_ml int default 3000,
  daily_steps_goal int default 10000,
  sleep_goal_hours numeric(3, 1) default 8,
  onboarded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Daily health logs (one row per metric entry; never deleted) ──────────
create table if not exists daily_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  log_date date not null default current_date,
  logged_at timestamptz not null default now(),
  weight_kg numeric(5, 1),
  body_fat_pct numeric(4, 1),
  muscle_pct numeric(4, 1),
  bmi numeric(4, 1),
  bp_systolic int,
  bp_diastolic int,
  resting_hr int,
  blood_sugar numeric(5, 1),
  oxygen_pct numeric(4, 1),
  temperature_c numeric(4, 1),
  sleep_hours numeric(4, 1),
  calories int,
  protein_g numeric(6, 1),
  carbs_g numeric(6, 1),
  fat_g numeric(6, 1),
  fiber_g numeric(6, 1),
  sugar_g numeric(6, 1),
  salt_g numeric(5, 2),
  meditation_minutes int,
  vitamins_taken boolean,
  supplements text,
  medication text,
  alcohol_units numeric(4, 1),
  cigarettes int,
  steps int,
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_daily_logs_user_date on daily_logs (user_id, log_date desc);

-- ── Water logs ───────────────────────────────────────────────────────────
create table if not exists water_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  amount_ml int not null check (amount_ml > 0),
  logged_at timestamptz not null default now(),
  log_date date not null default current_date
);
create index if not exists idx_water_logs_user_date on water_logs (user_id, log_date desc);

-- ── Meals (food tracker w/ AI photo analysis) ────────────────────────────
create table if not exists meals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  name text not null,
  meal_type meal_type not null default 'snack',
  image_url text,
  calories int,
  protein_g numeric(6, 1),
  carbs_g numeric(6, 1),
  fat_g numeric(6, 1),
  fiber_g numeric(6, 1),
  sugar_g numeric(6, 1),
  portion_size text,
  health_rating int check (health_rating between 1 and 10),
  ai_confidence numeric(4, 3) check (ai_confidence between 0 and 1),
  ai_comments text,
  eaten_at timestamptz not null default now(),
  log_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists idx_meals_user_date on meals (user_id, log_date desc);
create index if not exists idx_meals_user_type on meals (user_id, meal_type);

-- ── Exercise library ─────────────────────────────────────────────────────
create table if not exists exercises (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  category text not null check (category in ('chest', 'back', 'legs', 'shoulders', 'arms', 'cardio', 'core')),
  description text,
  is_custom boolean not null default false,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_exercises_category on exercises (category);

-- ── Workout sessions + sets ──────────────────────────────────────────────
create table if not exists workout_sessions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  name text not null default 'Workout',
  category text,
  duration_minutes int,
  calories_burned int,
  notes text,
  performed_at timestamptz not null default now(),
  log_date date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists idx_workout_sessions_user_date on workout_sessions (user_id, log_date desc);

create table if not exists workout_sets (
  id uuid primary key default uuid_generate_v4(),
  session_id uuid not null references workout_sessions (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  exercise_id uuid references exercises (id) on delete set null,
  exercise_name text not null,
  set_number int not null default 1,
  weight_kg numeric(6, 2),
  reps int,
  rpe numeric(3, 1) check (rpe between 1 and 10),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists idx_workout_sets_session on workout_sets (session_id);
create index if not exists idx_workout_sets_user_exercise on workout_sets (user_id, exercise_name, created_at desc);

-- ── Goals ────────────────────────────────────────────────────────────────
create table if not exists goals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  metric goal_metric not null,
  target_value numeric(8, 2) not null,
  start_value numeric(8, 2),
  unit text not null,
  deadline date,
  achieved boolean not null default false,
  achieved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_goals_user on goals (user_id, created_at desc);

-- ── Health scores (AI-evaluated, one per user per day) ───────────────────
create table if not exists health_scores (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  score_date date not null default current_date,
  total_score int not null check (total_score between 0 and 100),
  nutrition_score int check (nutrition_score between 0 and 100),
  hydration_score int check (hydration_score between 0 and 100),
  exercise_score int check (exercise_score between 0 and 100),
  sleep_score int check (sleep_score between 0 and 100),
  recovery_score int check (recovery_score between 0 and 100),
  consistency_score int check (consistency_score between 0 and 100),
  explanation text,
  recommendations jsonb default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, score_date)
);
create index if not exists idx_health_scores_user_date on health_scores (user_id, score_date desc);

-- ── Daily tasks ──────────────────────────────────────────────────────────
create table if not exists tasks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  task_date date not null default current_date,
  title text not null,
  category text,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, task_date, title)
);
create index if not exists idx_tasks_user_date on tasks (user_id, task_date desc);

-- ── Habits + habit logs ──────────────────────────────────────────────────
create table if not exists habits (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  name text not null,
  icon text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists habit_logs (
  id uuid primary key default uuid_generate_v4(),
  habit_id uuid not null references habits (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  log_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);
create index if not exists idx_habit_logs_user_date on habit_logs (user_id, log_date desc);

-- ── Gamification ─────────────────────────────────────────────────────────
create table if not exists achievements (
  id uuid primary key default uuid_generate_v4(),
  code text not null unique,
  title text not null,
  description text,
  icon text,
  xp_reward int not null default 50
);

create table if not exists user_achievements (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  achievement_id uuid not null references achievements (id) on delete cascade,
  earned_at timestamptz not null default now(),
  unique (user_id, achievement_id)
);

create table if not exists user_xp (
  user_id uuid primary key references profiles (id) on delete cascade,
  xp int not null default 0,
  level int not null default 1,
  updated_at timestamptz not null default now()
);

-- ── AI conversations (coach) ─────────────────────────────────────────────
create table if not exists ai_conversations (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now()
);

create table if not exists ai_messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid not null references ai_conversations (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_messages_conversation on ai_messages (conversation_id, created_at);

-- ── Progress photos ──────────────────────────────────────────────────────
create table if not exists progress_photos (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  image_url text not null,
  photo_type text default 'body',
  notes text,
  taken_at date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists idx_progress_photos_user on progress_photos (user_id, taken_at desc);

-- ── Reports ──────────────────────────────────────────────────────────────
create table if not exists reports (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  report_type text not null check (report_type in ('weekly', 'monthly')),
  period_start date not null,
  period_end date not null,
  content jsonb not null,
  created_at timestamptz not null default now()
);

-- ── Notifications ────────────────────────────────────────────────────────
create table if not exists notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references profiles (id) on delete cascade,
  title text not null,
  body text,
  category text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user on notifications (user_id, created_at desc);

-- ── Admin logs ───────────────────────────────────────────────────────────
create table if not exists admin_logs (
  id uuid primary key default uuid_generate_v4(),
  admin_id uuid not null references profiles (id) on delete cascade,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════════
-- Row Level Security — users only see their own data
-- ════════════════════════════════════════════════════════════════════════
alter table profiles enable row level security;
alter table daily_logs enable row level security;
alter table water_logs enable row level security;
alter table meals enable row level security;
alter table exercises enable row level security;
alter table workout_sessions enable row level security;
alter table workout_sets enable row level security;
alter table goals enable row level security;
alter table health_scores enable row level security;
alter table tasks enable row level security;
alter table habits enable row level security;
alter table habit_logs enable row level security;
alter table achievements enable row level security;
alter table user_achievements enable row level security;
alter table user_xp enable row level security;
alter table ai_conversations enable row level security;
alter table ai_messages enable row level security;
alter table progress_photos enable row level security;
alter table reports enable row level security;
alter table notifications enable row level security;
alter table admin_logs enable row level security;

drop policy if exists "own profile read" on profiles;
drop policy if exists "own profile insert" on profiles;
drop policy if exists "own profile update" on profiles;
create policy "own profile read" on profiles for select using (auth.uid() = id);
create policy "own profile insert" on profiles for insert with check (auth.uid() = id);
create policy "own profile update" on profiles for update using (auth.uid() = id);

-- Generic per-user policies
do $$
declare
  t text;
begin
  foreach t in array array[
    'daily_logs', 'water_logs', 'meals', 'workout_sessions', 'workout_sets',
    'goals', 'health_scores', 'tasks', 'habits', 'habit_logs',
    'user_achievements', 'ai_conversations', 'ai_messages',
    'progress_photos', 'reports', 'notifications'
  ]
  loop
    execute format('drop policy if exists "own rows select" on %I', t);
    execute format('drop policy if exists "own rows insert" on %I', t);
    execute format('drop policy if exists "own rows update" on %I', t);
    execute format('create policy "own rows select" on %I for select using (auth.uid() = user_id)', t);
    execute format('create policy "own rows insert" on %I for insert with check (auth.uid() = user_id)', t);
    execute format('create policy "own rows update" on %I for update using (auth.uid() = user_id)', t);
  end loop;
end $$;

drop policy if exists "own xp select" on user_xp;
drop policy if exists "own xp insert" on user_xp;
drop policy if exists "own xp update" on user_xp;
create policy "own xp select" on user_xp for select using (auth.uid() = user_id);
create policy "own xp insert" on user_xp for insert with check (auth.uid() = user_id);
create policy "own xp update" on user_xp for update using (auth.uid() = user_id);

-- Habit logs may be removed by their owner (unticking a habit for today)
drop policy if exists "own rows delete" on habit_logs;
create policy "own rows delete" on habit_logs for delete using (auth.uid() = user_id);

-- Exercise library: everyone reads, users manage their own custom entries
drop policy if exists "exercises read" on exercises;
drop policy if exists "exercises insert custom" on exercises;
create policy "exercises read" on exercises for select using (true);
create policy "exercises insert custom" on exercises for insert with check (is_custom and created_by = auth.uid());

-- Achievements catalog is public-read
drop policy if exists "achievements read" on achievements;
create policy "achievements read" on achievements for select using (true);

-- Admin logs: admins only
drop policy if exists "admin logs" on admin_logs;
create policy "admin logs" on admin_logs for all using (
  exists (select 1 from profiles where id = auth.uid() and role = 'admin')
);

-- ════════════════════════════════════════════════════════════════════════
-- Triggers
-- ════════════════════════════════════════════════════════════════════════

-- Auto-create profile + xp row on signup
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', 'New User'), new.email)
  on conflict (id) do nothing;
  insert into public.user_xp (user_id) values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Keep updated_at fresh
create or replace function touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
drop trigger if exists profiles_touch on profiles;
create trigger profiles_touch before update on profiles
  for each row execute function touch_updated_at();

-- ════════════════════════════════════════════════════════════════════════
-- Seed data
-- ════════════════════════════════════════════════════════════════════════
insert into exercises (name, category) values
  ('Bench Press', 'chest'), ('Incline Dumbbell Press', 'chest'), ('Push-Up', 'chest'), ('Cable Fly', 'chest'),
  ('Deadlift', 'back'), ('Pull-Up', 'back'), ('Barbell Row', 'back'), ('Lat Pulldown', 'back'),
  ('Squat', 'legs'), ('Leg Press', 'legs'), ('Romanian Deadlift', 'legs'), ('Lunge', 'legs'), ('Calf Raise', 'legs'),
  ('Overhead Press', 'shoulders'), ('Lateral Raise', 'shoulders'), ('Face Pull', 'shoulders'),
  ('Barbell Curl', 'arms'), ('Hammer Curl', 'arms'), ('Triceps Pushdown', 'arms'), ('Skull Crusher', 'arms'),
  ('Running', 'cardio'), ('Cycling', 'cardio'), ('Rowing', 'cardio'), ('Jump Rope', 'cardio'), ('Swimming', 'cardio'),
  ('Plank', 'core'), ('Crunch', 'core'), ('Hanging Leg Raise', 'core'), ('Russian Twist', 'core')
on conflict (name) do nothing;

insert into achievements (code, title, description, icon, xp_reward) values
  ('first_log', 'First Steps', 'Log your first health entry', '👣', 25),
  ('streak_7', 'One Week Strong', '7 day logging streak', '🔥', 100),
  ('streak_30', '30 Day Streak', '30 days of consistency', '🏆', 500),
  ('workouts_10', 'Gym Rat', 'Complete 10 workouts', '💪', 150),
  ('workouts_100', 'Centurion', 'Complete 100 workouts', '🦾', 1000),
  ('meals_50', 'Mindful Eater', 'Log 50 healthy meals', '🥗', 300),
  ('perfect_week', 'Perfect Week', 'Complete all tasks for 7 days', '⭐', 400),
  ('hydration_hero', 'Hydration Hero', 'Hit your water goal 14 days in a row', '💧', 200),
  ('weight_milestone', 'Transformation', 'Reach your target weight', '🎯', 1000)
on conflict (code) do nothing;

-- ════════════════════════════════════════════════════════════════════════
-- Storage buckets + policies (best-effort)
-- The SQL editor role may not be allowed to touch storage tables in newer
-- projects. If this block raises a NOTICE about being skipped, create the
-- buckets and policies in Dashboard → Storage instead (see README).
-- ════════════════════════════════════════════════════════════════════════
do $$
begin
  insert into storage.buckets (id, name, public) values
    ('meal-photos', 'meal-photos', true),
    ('progress-photos', 'progress-photos', false),
    ('avatars', 'avatars', true)
  on conflict (id) do nothing;
exception when others then
  raise notice 'Skipped bucket creation (%). Create buckets meal-photos (public), progress-photos (private), avatars (public) in Dashboard -> Storage.', sqlerrm;
end $$;

do $$
begin
  execute 'drop policy if exists "meal photos user write" on storage.objects';
  execute 'drop policy if exists "meal photos public read" on storage.objects';
  execute 'drop policy if exists "progress photos user all" on storage.objects';
  execute 'drop policy if exists "avatars user write" on storage.objects';
  execute 'drop policy if exists "avatars public read" on storage.objects';

  execute 'create policy "meal photos user write" on storage.objects for insert
    with check (bucket_id = ''meal-photos'' and auth.uid()::text = (storage.foldername(name))[1])';
  execute 'create policy "meal photos public read" on storage.objects for select
    using (bucket_id = ''meal-photos'')';
  execute 'create policy "progress photos user all" on storage.objects for all
    using (bucket_id = ''progress-photos'' and auth.uid()::text = (storage.foldername(name))[1])';
  execute 'create policy "avatars user write" on storage.objects for insert
    with check (bucket_id = ''avatars'' and auth.uid()::text = (storage.foldername(name))[1])';
  execute 'create policy "avatars public read" on storage.objects for select
    using (bucket_id = ''avatars'')';
exception when others then
  raise notice 'Skipped storage policies (%). Create them in Dashboard -> Storage -> Policies (see README).', sqlerrm;
end $$;
