-- Keep a submitted attempt unique even if a client retries with a new request ID.
create unique index lycium_assessment_attempts_logical_identity_idx
  on public.lycium_assessment_attempts(user_id, course_id, course_version, activity_id, attempt_number);
