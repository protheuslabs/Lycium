begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'enrollment-a@example.test', '', now(), now(), now()),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'enrollment-b@example.test', '', now(), now(), now());

insert into public.lycium_courses (id, title, status)
values ('enrollment-security-course', 'Enrollment security fixture', 'published');

set local role anon;
select throws_ok(
  $$select * from public.lycium_course_enrollments$$,
  '42501', null, 'anonymous visitors cannot read private enrollments'
);
select throws_ok(
  $$insert into public.lycium_course_enrollments (course_id) values ('enrollment-security-course')$$,
  '42501', null, 'anonymous visitors cannot create enrollments'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111111', true);
insert into public.lycium_course_enrollments (course_id) values ('enrollment-security-course');
select is((select count(*) from public.lycium_course_enrollments), 1::bigint, 'a learner can read their own enrollment');
select throws_ok(
  $$insert into public.lycium_course_enrollments (user_id, course_id) values ('22222222-2222-4222-8222-222222222222', 'enrollment-security-course')$$,
  '42501', null, 'a learner cannot assign enrollment to another account'
);
select lives_ok(
  $$insert into public.lycium_course_enrollments (course_id) values ('enrollment-security-course') on conflict (user_id, course_id) do nothing$$,
  'repeated enrollment is idempotent'
);
select is((select count(*) from public.lycium_course_enrollments), 1::bigint, 'duplicate enrollment requests retain one record');
select throws_ok(
  $$update public.lycium_course_enrollments set user_id = '22222222-2222-4222-8222-222222222222' where course_id = 'enrollment-security-course'$$,
  '42501', null, 'a learner cannot reassign enrollment ownership'
);
select lives_ok(
  $$update public.lycium_course_enrollments set status = 'completed' where course_id = 'enrollment-security-course'$$,
  'a learner can update their own enrollment status'
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222222', true);
select is((select count(*) from public.lycium_course_enrollments), 0::bigint, 'a different learner cannot read the first learner enrollment');
select throws_ok(
  $$insert into public.lycium_course_enrollments (course_id) values ('missing-or-unpublished-course')$$,
  '42501', null, 'learners cannot enroll in courses that are not published'
);

select * from finish();
rollback;
