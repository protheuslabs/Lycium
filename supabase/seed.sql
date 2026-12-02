-- Small, non-sensitive local seed for shared subject filters. Library publications are
-- imported idempotently from the checked-in manifest with `pnpm library:import`.
insert into public.academic_disciplines (id, name, status)
values
  ('biology', 'Biology', 'published'),
  ('chemistry', 'Chemistry', 'published'),
  ('engineering', 'Engineering', 'published'),
  ('mathematics', 'Mathematics', 'published'),
  ('physics', 'Physics', 'published')
on conflict (id) do update set name = excluded.name, status = excluded.status;
