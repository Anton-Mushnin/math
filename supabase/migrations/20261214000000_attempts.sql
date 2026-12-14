create type public.game_mode as enum ('practice', 'speed');

create table public.attempts (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id uuid not null,
  grade smallint not null check (grade between 6 and 9),
  topic_id text not null check (topic_id ~ '^[a-z0-9-]{1,100}$'),
  mission_id text not null check (mission_id ~ '^[a-z0-9-]{1,100}$'),
  mode public.game_mode not null,
  completed_at timestamptz not null,
  answered integer not null check (answered >= 0),
  correct integer not null check (correct between 0 and answered),
  best_combo integer not null check (best_combo between 0 and correct),
  xp integer not null check (xp between 0 and correct::bigint * 30),
  stars smallint not null check (stars between 0 and 3),
  primary key (user_id, id),
  constraint round_result check (
    (mode = 'speed' and stars = 0)
    or (mode = 'practice' and answered = 10 and stars = case
      when correct = 10 then 3 when correct >= 8 then 2 when correct >= 6 then 1 else 0 end)
  )
);

alter table public.attempts enable row level security;
revoke all on public.attempts from anon, authenticated;
grant usage on type public.game_mode to authenticated;
grant select, insert on public.attempts to authenticated;

create policy "Read own attempts" on public.attempts
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Insert own attempts" on public.attempts
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Derive mission records from the same append-only history used by the app.
create view public.mission_progress with (security_invoker = true) as
select user_id, grade, topic_id, mission_id, mode, max(stars) as stars,
  max(correct) as best_correct, max(best_combo) as best_combo, count(*) as rounds
from public.attempts group by user_id, grade, topic_id, mission_id, mode;
revoke all on public.mission_progress from anon, authenticated;
grant select on public.mission_progress to authenticated;

create view public.grade_achievements with (security_invoker = true) as
select user_id, grade,
  bool_or(mode = 'practice') as first_round,
  bool_or(stars = 3) as perfect_round,
  bool_or(best_combo >= 5) as on_a_roll,
  bool_or(mode = 'speed' and answered > 0) as against_the_clock
from public.attempts group by user_id, grade;
revoke all on public.grade_achievements from anon, authenticated;
grant select on public.grade_achievements to authenticated;
