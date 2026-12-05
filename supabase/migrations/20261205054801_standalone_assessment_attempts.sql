-- Extend self-study attempts to standalone assessment revisions while retaining
-- the existing course-associated identity and publication checks.
alter table public.lycium_assessment_attempts
  alter column course_id drop not null,
  alter column course_version drop not null,
  add column assessment_id text,
  add column assessment_revision integer,
  add constraint lycium_assessment_attempts_assessment_identity_check check (
    (assessment_id is null and assessment_revision is null)
    or (length(trim(assessment_id)) > 0 and assessment_revision > 0)
  ),
  add constraint lycium_assessment_attempts_document_identity_check check (
    (course_id is not null and course_version is not null and assessment_id is null and assessment_revision is null)
    or (course_id is null and course_version is null and assessment_id is not null and assessment_revision is not null)
  );

create unique index lycium_assessment_attempts_standalone_identity_idx
  on public.lycium_assessment_attempts(user_id, assessment_id, assessment_revision, activity_id, attempt_number);

create policy lycium_assessment_attempts_insert_own_standalone_self_study
  on public.lycium_assessment_attempts for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and result_kind = 'self_study'
    and (
      (assessment_id is not null and course_id is null and course_version is null)
      or (assessment_id is null and course_id is not null and exists (
        select 1 from public.lycium_courses c
        where c.id = course_id and c.status = 'published'
      ))
    )
  );

grant insert (id, course_id, course_version, assessment_id, assessment_revision, activity_id, attempt_number, score, max_score, score_percent, response)
  on public.lycium_assessment_attempts to authenticated;
