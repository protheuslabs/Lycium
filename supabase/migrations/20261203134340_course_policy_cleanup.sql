-- Keep the existing access boundaries unchanged while planning auth values once per statement.
drop policy if exists lycium_courses_owner_read on public.lycium_courses;
create policy lycium_courses_owner_read on public.lycium_courses
  for select to authenticated using (owner_user_id=(select auth.uid()));

drop policy if exists lycium_courses_owner_insert on public.lycium_courses;
create policy lycium_courses_owner_insert on public.lycium_courses
  for insert to authenticated
  with check (owner_user_id=(select auth.uid()) and status='draft' and published_version is null);

drop policy if exists lycium_course_versions_owner_read on public.lycium_course_versions;
create policy lycium_course_versions_owner_read on public.lycium_course_versions
  for select to authenticated using (exists(
    select 1 from public.lycium_courses c where c.id=course_id and c.owner_user_id=(select auth.uid())
  ));

drop policy if exists lycium_course_versions_owner_insert on public.lycium_course_versions;
create policy lycium_course_versions_owner_insert on public.lycium_course_versions
  for insert to authenticated with check (
    created_by=(select auth.uid())
    and exists(select 1 from public.lycium_courses c where c.id=course_id and c.owner_user_id=(select auth.uid()) and c.status in ('draft','published'))
  );
