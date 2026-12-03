-- Minimal curriculum evidence, persistent Lycium course versions, and directory mappings.
create table public.academic_course_evidence (
  id text primary key,
  catalog_course_id text not null references public.academic_catalog_courses(id) on delete cascade,
  evidence_type text not null check (evidence_type in ('syllabus','curriculum','catalog-detail')),
  academic_term text,
  source_record_id text references public.source_records(id) on delete set null,
  learning_objectives jsonb not null default '[]'::jsonb check (jsonb_typeof(learning_objectives) = 'array'),
  topic_coverage jsonb not null default '[]'::jsonb check (jsonb_typeof(topic_coverage) = 'array'),
  required_materials jsonb not null default '[]'::jsonb check (jsonb_typeof(required_materials) = 'array'),
  verification_status text not null default 'unverified' check (verification_status in ('unverified','verified','inferred')),
  metadata jsonb not null default '{}'::jsonb,
  status public.library_record_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index academic_course_evidence_course_idx on public.academic_course_evidence(catalog_course_id,status);

create table public.lycium_courses (
  id text primary key,
  title text not null check (length(trim(title)) > 0),
  short_description text not null default '',
  discipline text,
  academic_level text,
  owner_user_id uuid references auth.users(id) on delete set null,
  created_by text not null default 'author',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_version integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lycium_courses_public_idx on public.lycium_courses(status,title);
create index lycium_courses_owner_idx on public.lycium_courses(owner_user_id,updated_at desc);

create table public.lycium_course_versions (
  course_id text not null references public.lycium_courses(id) on delete cascade,
  version integer not null check (version > 0),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  validation jsonb not null default '{}'::jsonb check (jsonb_typeof(validation) = 'object'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (course_id,version)
);
create index lycium_course_versions_created_idx on public.lycium_course_versions(course_id,created_at desc);
alter table public.lycium_courses add constraint lycium_courses_published_version_fk
  foreign key (id,published_version) references public.lycium_course_versions(course_id,version) deferrable initially deferred;

create table public.academic_course_mappings (
  id text primary key,
  catalog_course_id text not null references public.academic_catalog_courses(id) on delete cascade,
  evidence_id text references public.academic_course_evidence(id) on delete set null,
  lycium_course_id text not null references public.lycium_courses(id) on delete cascade,
  lycium_module_id text,
  lycium_section_id text,
  mapping_status text not null default 'proposed' check (mapping_status in ('unmapped','partial','mapped','needs-review','proposed')),
  verification_status text not null default 'proposed' check (verification_status in ('proposed','verified','inferred')),
  rationale text not null default '',
  source_record_id text references public.source_records(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (catalog_course_id,lycium_course_id,lycium_module_id,lycium_section_id)
);
create index academic_course_mappings_catalog_idx on public.academic_course_mappings(catalog_course_id,mapping_status);
create index academic_course_mappings_course_idx on public.academic_course_mappings(lycium_course_id,mapping_status);

alter table public.academic_course_evidence enable row level security;
alter table public.lycium_courses enable row level security;
alter table public.lycium_course_versions enable row level security;
alter table public.academic_course_mappings enable row level security;

create policy academic_course_evidence_public_read on public.academic_course_evidence
  for select to anon,authenticated using (status='published' and verification_status in ('verified','inferred'));
create policy lycium_courses_published_read on public.lycium_courses
  for select to anon,authenticated using (status='published');
create policy lycium_courses_owner_read on public.lycium_courses
  for select to authenticated using (owner_user_id=auth.uid());
create policy lycium_courses_owner_insert on public.lycium_courses
  for insert to authenticated with check (owner_user_id=auth.uid() and status='draft' and published_version is null);
create policy lycium_courses_owner_update on public.lycium_courses
  for update to authenticated using (owner_user_id=auth.uid() and status='draft') with check (owner_user_id=auth.uid() and status='draft' and published_version is null);
create policy lycium_course_versions_published_read on public.lycium_course_versions
  for select to anon,authenticated using (exists(select 1 from public.lycium_courses c where c.id=course_id and c.status='published' and c.published_version=version));
create policy lycium_course_versions_owner_read on public.lycium_course_versions
  for select to authenticated using (exists(select 1 from public.lycium_courses c where c.id=course_id and c.owner_user_id=auth.uid()));
create policy lycium_course_versions_owner_insert on public.lycium_course_versions
  for insert to authenticated with check (
    created_by=auth.uid()
    and exists(select 1 from public.lycium_courses c where c.id=course_id and c.owner_user_id=auth.uid() and c.status='draft')
  );
create policy academic_course_mappings_public_read on public.academic_course_mappings
  for select to anon,authenticated using (
    mapping_status <> 'unmapped'
    and exists(select 1 from public.academic_catalog_courses cc where cc.id=catalog_course_id and cc.status='published')
    and exists(select 1 from public.lycium_courses lc where lc.id=lycium_course_id and lc.status='published')
  );

grant select on public.academic_course_evidence,public.lycium_courses,public.lycium_course_versions,public.academic_course_mappings to anon,authenticated;
grant insert on public.lycium_courses to authenticated;
grant update(title,short_description,discipline,academic_level) on public.lycium_courses to authenticated;
grant insert on public.lycium_course_versions to authenticated;
grant all on public.academic_course_evidence,public.lycium_courses,public.lycium_course_versions,public.academic_course_mappings to service_role;
revoke update,delete on public.lycium_course_versions from anon,authenticated,public;
revoke insert,update,delete,truncate,references,trigger on public.academic_course_evidence,public.academic_course_mappings from anon,authenticated,public;
revoke insert,delete,truncate,references,trigger on public.lycium_courses from anon,authenticated,public;
revoke update,delete,truncate,references,trigger on public.lycium_course_versions from anon,authenticated,public;
