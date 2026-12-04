-- Private learner progress and immutable self-study assessment/practice history.
create table public.lycium_course_learning_progress (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id text not null references public.lycium_courses(id) on delete cascade,
  completed_section_ids text[] not null default '{}',
  section_statuses jsonb not null default '{}'::jsonb check (jsonb_typeof(section_statuses) = 'object'),
  last_visited_section_id text,
  completion_state text not null default 'in_progress' check (completion_state in ('in_progress','completed')),
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
create index lycium_course_learning_progress_user_updated_idx
  on public.lycium_course_learning_progress(user_id, updated_at desc);

create table public.lycium_assessment_attempts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id text not null,
  course_version integer not null,
  activity_id text not null check (length(trim(activity_id)) > 0),
  attempt_number integer not null check (attempt_number > 0),
  score numeric not null check (score >= 0),
  max_score numeric not null check (max_score > 0 and score <= max_score),
  score_percent numeric not null check (score_percent between 0 and 100),
  result_kind text not null default 'self_study' check (result_kind = 'self_study'),
  response jsonb not null check (jsonb_typeof(response) = 'object'),
  submitted_at timestamptz not null default now(),
  foreign key (course_id, course_version)
    references public.lycium_course_versions(course_id, version) on delete cascade
);
create index lycium_assessment_attempts_user_course_idx
  on public.lycium_assessment_attempts(user_id, course_id, course_version, submitted_at desc);

create table public.lycium_practice_sessions (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_data jsonb not null check (jsonb_typeof(session_data) = 'object' and pg_column_size(session_data) <= 262144),
  completed_count integer not null default 0 check (completed_count >= 0),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  finished boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lycium_practice_sessions_user_updated_idx
  on public.lycium_practice_sessions(user_id, updated_at desc);

create function public.touch_lycium_learner_record_updated_at()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger lycium_course_learning_progress_touch_updated_at
  before update on public.lycium_course_learning_progress
  for each row execute function public.touch_lycium_learner_record_updated_at();
create trigger lycium_practice_sessions_touch_updated_at
  before update on public.lycium_practice_sessions
  for each row execute function public.touch_lycium_learner_record_updated_at();

alter table public.lycium_course_learning_progress enable row level security;
alter table public.lycium_assessment_attempts enable row level security;
alter table public.lycium_practice_sessions enable row level security;

create policy lycium_course_learning_progress_select_own
  on public.lycium_course_learning_progress for select to authenticated
  using ((select auth.uid()) = user_id);
create policy lycium_course_learning_progress_insert_own_published
  on public.lycium_course_learning_progress for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.lycium_courses c where c.id = course_id and c.status = 'published'
  ));
create policy lycium_course_learning_progress_update_own
  on public.lycium_course_learning_progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.lycium_courses c where c.id = course_id and c.status = 'published'
  ));

create policy lycium_assessment_attempts_select_own
  on public.lycium_assessment_attempts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy lycium_assessment_attempts_insert_own_published
  on public.lycium_assessment_attempts for insert to authenticated
  with check ((select auth.uid()) = user_id and exists (
    select 1 from public.lycium_courses c where c.id = course_id and c.status = 'published'
  ));

create policy lycium_practice_sessions_select_own
  on public.lycium_practice_sessions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy lycium_practice_sessions_insert_own
  on public.lycium_practice_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy lycium_practice_sessions_update_own
  on public.lycium_practice_sessions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.lycium_course_learning_progress, public.lycium_assessment_attempts,
  public.lycium_practice_sessions from public, anon, authenticated;
grant select on public.lycium_course_learning_progress, public.lycium_assessment_attempts,
  public.lycium_practice_sessions to authenticated;
grant insert (course_id, completed_section_ids, section_statuses, last_visited_section_id, completion_state)
  on public.lycium_course_learning_progress to authenticated;
grant update (completed_section_ids, section_statuses, last_visited_section_id, completion_state)
  on public.lycium_course_learning_progress to authenticated;
grant insert (id, course_id, course_version, activity_id, attempt_number, score, max_score, score_percent, response)
  on public.lycium_assessment_attempts to authenticated;
grant insert (id, session_data, completed_count, attempt_count, finished)
  on public.lycium_practice_sessions to authenticated;
grant update (session_data, completed_count, attempt_count, finished)
  on public.lycium_practice_sessions to authenticated;
grant all on public.lycium_course_learning_progress, public.lycium_assessment_attempts,
  public.lycium_practice_sessions to service_role;
revoke all on function public.touch_lycium_learner_record_updated_at() from public, anon, authenticated;
grant execute on function public.touch_lycium_learner_record_updated_at() to authenticated, service_role;
