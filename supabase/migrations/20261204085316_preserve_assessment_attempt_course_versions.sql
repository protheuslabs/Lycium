-- Keep historical assessment attempts tied to an immutable course version.
alter table public.lycium_assessment_attempts
  drop constraint lycium_assessment_attempts_course_id_course_version_fkey;

alter table public.lycium_assessment_attempts
  add constraint lycium_assessment_attempts_course_version_fkey
  foreign key (course_id, course_version)
  references public.lycium_course_versions(course_id, version) on delete restrict;
