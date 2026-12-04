-- Authenticated learner enrollment in published Lycium courses.
create table public.lycium_course_enrollments (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  course_id text not null references public.lycium_courses(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'withdrawn')),
  enrolled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id)
);

create index lycium_course_enrollments_user_updated_idx
  on public.lycium_course_enrollments(user_id, updated_at desc);

create function public.touch_lycium_course_enrollment_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger lycium_course_enrollments_touch_updated_at
  before update on public.lycium_course_enrollments
  for each row execute function public.touch_lycium_course_enrollment_updated_at();

alter table public.lycium_course_enrollments enable row level security;

create policy lycium_course_enrollments_select_own
  on public.lycium_course_enrollments for select to authenticated
  using ((select auth.uid()) = user_id);

create policy lycium_course_enrollments_insert_own_published
  on public.lycium_course_enrollments for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'active'
    and exists (
      select 1 from public.lycium_courses c
      where c.id = course_id and c.status = 'published'
    )
  );

create policy lycium_course_enrollments_update_own
  on public.lycium_course_enrollments for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.lycium_course_enrollments from public, anon, authenticated;
grant select on public.lycium_course_enrollments to authenticated;
grant insert (course_id) on public.lycium_course_enrollments to authenticated;
grant update (status) on public.lycium_course_enrollments to authenticated;
grant all on public.lycium_course_enrollments to service_role;
revoke all on function public.touch_lycium_course_enrollment_updated_at() from public, anon, authenticated;
grant execute on function public.touch_lycium_course_enrollment_updated_at() to authenticated, service_role;
