begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'learner-records-a@example.test', '', now(), now(), now()),
  ('44444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated', 'learner-records-b@example.test', '', now(), now(), now());

insert into public.lycium_courses (id, title, status, published_version)
values ('learner-records-security-course', 'Learner records security fixture', 'published', 1);
insert into public.lycium_course_versions (course_id, version, document, validation)
values ('learner-records-security-course', 1, '{}'::jsonb, '{"valid":true}'::jsonb);

set local role anon;
select throws_ok($$select * from public.lycium_course_learning_progress$$, '42501', null, 'anonymous users cannot read progress');
select throws_ok($$select * from public.lycium_assessment_attempts$$, '42501', null, 'anonymous users cannot read assessment attempts');
select throws_ok($$select * from public.lycium_practice_sessions$$, '42501', null, 'anonymous users cannot read practice sessions');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333333', true);
insert into public.lycium_course_learning_progress (course_id, completed_section_ids)
values ('learner-records-security-course', array['section-1']);
select is((select count(*) from public.lycium_course_learning_progress), 1::bigint, 'a learner reads their own progress');
select throws_ok($$insert into public.lycium_course_learning_progress (user_id, course_id) values ('44444444-4444-4444-8444-444444444444', 'learner-records-security-course')$$, '42501', null, 'a learner cannot assign progress to another account');

insert into public.lycium_assessment_attempts (id, course_id, course_version, activity_id, attempt_number, score, max_score, score_percent, response)
values ('55555555-5555-4555-8555-555555555555', 'learner-records-security-course', 1, 'quiz-1', 1, 1, 2, 50, '{"attemptNumber":1}'::jsonb);
select is((select count(*) from public.lycium_assessment_attempts), 1::bigint, 'a learner reads their own attempt');
select lives_ok($$insert into public.lycium_assessment_attempts (id, course_id, course_version, activity_id, attempt_number, score, max_score, score_percent, response) values ('55555555-5555-4555-8555-555555555555', 'learner-records-security-course', 1, 'quiz-1', 1, 1, 2, 50, '{"attemptNumber":1}'::jsonb) on conflict do nothing$$, 'retrying the same attempt is idempotent');
select is((select count(*) from public.lycium_assessment_attempts), 1::bigint, 'a repeated attempt does not create another record');
select throws_ok($$update public.lycium_assessment_attempts set score = 2 where activity_id = 'quiz-1'$$, '42501', null, 'submitted assessment attempts cannot be changed');
select throws_ok($$delete from public.lycium_assessment_attempts where activity_id = 'quiz-1'$$, '42501', null, 'submitted assessment attempts cannot be deleted');
select throws_ok($$insert into public.lycium_assessment_attempts (user_id, id, course_id, course_version, activity_id, attempt_number, score, max_score, score_percent, response) values ('44444444-4444-4444-8444-444444444444', '66666666-6666-4666-8666-666666666666', 'learner-records-security-course', 1, 'quiz-1', 2, 1, 2, 50, '{}'::jsonb)$$, '42501', null, 'a learner cannot assign an attempt to another account');

insert into public.lycium_practice_sessions (id, session_data, completed_count, attempt_count)
values ('77777777-7777-4777-8777-777777777777', '{"answers":[]}'::jsonb, 0, 0);
select is((select count(*) from public.lycium_practice_sessions), 1::bigint, 'a learner reads their own practice session');
select throws_ok($$insert into public.lycium_practice_sessions (user_id, id, session_data) values ('44444444-4444-4444-8444-444444444444', '88888888-8888-4888-8888-888888888888', '{}'::jsonb)$$, '42501', null, 'a learner cannot assign a practice session to another account');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444444', true);
select is((select count(*) from public.lycium_course_learning_progress), 0::bigint, 'another learner cannot read the first learner progress');
select is((select count(*) from public.lycium_assessment_attempts), 0::bigint, 'another learner cannot read the first learner attempts');
select is((select count(*) from public.lycium_practice_sessions), 0::bigint, 'another learner cannot read the first learner practice sessions');
reset role;
select throws_ok($$delete from public.lycium_course_versions where course_id = 'learner-records-security-course' and version = 1$$, '23503', null, 'a course version with historical attempts cannot be deleted');

select * from finish();
rollback;
