-- Lycium Library and minimal Academic Directory foundation.
-- Reader content is served only from Lycium's Supabase tables and Storage.

create type public.library_record_status as enum ('draft', 'published', 'restricted');
create type public.library_asset_access as enum ('public', 'restricted');

create table public.source_records (
  id text primary key,
  source_kind text not null check (source_kind in ('publisher', 'repository', 'institution_catalog', 'other')),
  source_url text not null check (source_url ~ '^https?://'),
  external_identifier text,
  accessed_at timestamptz,
  source_version text,
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[0-9a-f]{64}$'),
  license jsonb,
  metadata jsonb not null default '{}'::jsonb,
  status public.library_record_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Academic Directory foundations only. A catalog course is deliberately not a Lycium course.
create table public.academic_institutions (
  id text primary key,
  name text not null check (length(trim(name)) > 0),
  institution_type text,
  country_code char(2),
  website_url text check (website_url is null or website_url ~ '^https?://'),
  source_record_id text references public.source_records(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  status public.library_record_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.academic_campuses (
  id text primary key,
  institution_id text not null references public.academic_institutions(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  location jsonb not null default '{}'::jsonb,
  source_record_id text references public.source_records(id) on delete set null,
  status public.library_record_status not null default 'draft',
  unique (institution_id, id)
);

create table public.academic_departments (
  id text primary key,
  institution_id text not null references public.academic_institutions(id) on delete cascade,
  campus_id text,
  name text not null check (length(trim(name)) > 0),
  department_code text,
  source_record_id text references public.source_records(id) on delete set null,
  status public.library_record_status not null default 'draft',
  unique (institution_id, id),
  foreign key (institution_id, campus_id) references public.academic_campuses(institution_id, id) on delete set null (campus_id)
);

create table public.academic_disciplines (
  id text primary key,
  parent_id text references public.academic_disciplines(id) on delete set null,
  name text not null check (length(trim(name)) > 0),
  external_identifier text,
  status public.library_record_status not null default 'published'
);

create table public.academic_catalogs (
  id text primary key,
  institution_id text not null references public.academic_institutions(id) on delete cascade,
  campus_id text,
  department_id text,
  catalog_name text not null,
  catalog_year text,
  term text,
  source_record_id text references public.source_records(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  status public.library_record_status not null default 'draft',
  foreign key (institution_id, campus_id) references public.academic_campuses(institution_id, id) on delete set null (campus_id),
  foreign key (institution_id, department_id) references public.academic_departments(institution_id, id) on delete set null (department_id)
);

create table public.academic_catalog_courses (
  id text primary key,
  catalog_id text not null references public.academic_catalogs(id) on delete cascade,
  subject_code text not null,
  course_number text not null,
  title text not null check (length(trim(title)) > 0),
  description text,
  credits jsonb,
  prerequisites text[] not null default '{}',
  course_url text check (course_url is null or course_url ~ '^https?://'),
  source_record_id text references public.source_records(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  status public.library_record_status not null default 'draft',
  unique (catalog_id, subject_code, course_number)
);

create table public.library_publications (
  id text primary key,
  title text not null check (length(trim(title)) > 0),
  subtitle text,
  description text,
  publication_type text not null default 'textbook',
  authors text[] not null default '{}',
  editors text[] not null default '{}',
  publisher text not null default '',
  published_at text,
  subjects text[] not null default '{}',
  tags text[] not null default '{}',
  language text not null default 'en',
  academic_level text,
  source_url text not null check (source_url ~ '^https?://'),
  source_record_id text references public.source_records(id) on delete set null,
  cover_asset_id text,
  license jsonb not null,
  isbn text,
  external_identifiers jsonb not null default '[]'::jsonb check (jsonb_typeof(external_identifiers) = 'array'),
  status public.library_record_status not null default 'draft',
  search_document tsvector not null default ''::tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.set_library_publication_search_document()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.search_document :=
    setweight(to_tsvector('english'::regconfig, coalesce(new.title, '') || ' ' || coalesce(new.subtitle, '') || ' ' || coalesce(new.description, '') || ' ' || coalesce(new.publisher, '') || ' ' || array_to_string(new.authors, ' ') || ' ' || array_to_string(new.editors, ' ')), 'A') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(new.title, '') || ' ' || coalesce(new.subtitle, '') || ' ' || coalesce(new.description, '') || ' ' || array_to_string(new.subjects, ' ') || ' ' || array_to_string(new.tags, ' ')), 'B');
  return new;
end;
$$;
create trigger library_publications_search_document_update
before insert or update of title, subtitle, description, publisher, authors, editors, subjects, tags
on public.library_publications
for each row execute function public.set_library_publication_search_document();

create table public.library_editions (
  id text primary key,
  publication_id text not null references public.library_publications(id) on delete cascade,
  version text not null,
  published_at text,
  imported_at timestamptz not null default now(),
  source_url text not null check (source_url ~ '^https?://'),
  source_record_id text references public.source_records(id) on delete set null,
  extraction_revision integer not null default 1 check (extraction_revision > 0),
  language text not null default 'en',
  academic_level text,
  page_count integer check (page_count is null or page_count >= 0),
  import_report jsonb not null default '{"status":"needs-review","nodeCount":0,"passageCount":0,"assetCount":0,"warnings":[]}'::jsonb,
  is_current boolean not null default false,
  status public.library_record_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (publication_id, id)
);
create unique index library_one_current_edition_per_publication on public.library_editions(publication_id) where is_current and status = 'published';
create index library_editions_publication_idx on public.library_editions(publication_id, is_current desc, published_at desc, id);

create table public.library_content_nodes (
  id text primary key,
  edition_id text not null references public.library_editions(id) on delete cascade,
  parent_node_id text,
  stable_anchor text not null,
  title text not null,
  kind text not null check (kind in ('part','chapter','section','subsection','front-matter','back-matter')),
  sort_order integer not null check (sort_order >= 0),
  source_url text check (source_url is null or source_url ~ '^https?://'),
  content_path text,
  attribution text,
  license jsonb,
  blocks jsonb not null default '[]'::jsonb check (jsonb_typeof(blocks) = 'array'),
  search_document tsvector generated always as (to_tsvector('english'::regconfig, coalesce(title, '')) || to_tsvector('simple'::regconfig, coalesce(title, ''))) stored,
  unique (edition_id, id),
  foreign key (edition_id, parent_node_id) references public.library_content_nodes(edition_id, id) on delete cascade
);
create index library_content_nodes_edition_order_idx on public.library_content_nodes(edition_id, parent_node_id, sort_order, id);
create index library_content_nodes_search_idx on public.library_content_nodes using gin(search_document);

create table public.library_passages (
  id text primary key,
  edition_id text not null references public.library_editions(id) on delete cascade,
  content_node_id text not null,
  stable_anchor text not null,
  passage_text text not null check (length(trim(passage_text)) > 0),
  source_page integer check (source_page is null or source_page > 0),
  source_url text not null check (source_url ~ '^https?://'),
  attribution text not null,
  license jsonb not null,
  status public.library_record_status not null default 'published',
  search_document tsvector generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(passage_text, '')), 'A') ||
    setweight(to_tsvector('simple'::regconfig, coalesce(passage_text, '')), 'B')
  ) stored,
  foreign key (edition_id, content_node_id) references public.library_content_nodes(edition_id, id) on delete cascade
);
create index library_passages_edition_page_idx on public.library_passages(edition_id, source_page, id);
create index library_passages_node_idx on public.library_passages(content_node_id);
create index library_passages_search_idx on public.library_passages using gin(search_document);

create table public.library_assets (
  id text primary key,
  edition_id text not null references public.library_editions(id) on delete cascade,
  content_node_id text,
  asset_kind text not null check (asset_kind in ('figure','cover','original-document','source-artifact','supplemental','derived')),
  storage_bucket text,
  storage_path text,
  external_url text check (external_url is null or external_url ~ '^https?://'),
  media_type text not null,
  content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[0-9a-f]{64}$'),
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  alt text,
  caption text,
  attribution text not null,
  license jsonb not null,
  access_level public.library_asset_access not null,
  source_record_id text references public.source_records(id) on delete set null,
  provenance jsonb not null default '{}'::jsonb,
  status public.library_record_status not null default 'draft',
  created_at timestamptz not null default now(),
  check ((storage_bucket is not null and storage_path is not null) or external_url is not null),
  check (access_level <> 'public' or storage_bucket = 'library-public'),
  foreign key (edition_id, content_node_id) references public.library_content_nodes(edition_id, id) on delete cascade
);
create index library_assets_node_idx on public.library_assets(content_node_id) where content_node_id is not null;
create index library_assets_edition_idx on public.library_assets(edition_id, asset_kind);
create index library_assets_storage_path_idx on public.library_assets(storage_bucket, storage_path) where storage_path is not null;
alter table public.library_publications add constraint library_publications_cover_asset_fk foreign key (cover_asset_id) references public.library_assets(id) on delete set null;

create index library_publications_search_idx on public.library_publications using gin(search_document);

-- Separate public and private buckets. Only verified public assets are put in the public bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('library-public', 'library-public', true, 104857600, array['application/pdf','application/epub+zip','image/jpeg','image/png','image/webp']::text[]),
  ('library-private', 'library-private', false, 104857600, array['application/pdf','application/epub+zip','image/jpeg','image/png','image/webp']::text[])
on conflict (id) do update set
  name = excluded.name,
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table public.source_records enable row level security;
alter table public.academic_institutions enable row level security;
alter table public.academic_campuses enable row level security;
alter table public.academic_departments enable row level security;
alter table public.academic_disciplines enable row level security;
alter table public.academic_catalogs enable row level security;
alter table public.academic_catalog_courses enable row level security;
alter table public.library_publications enable row level security;
alter table public.library_editions enable row level security;
alter table public.library_content_nodes enable row level security;
alter table public.library_passages enable row level security;
alter table public.library_assets enable row level security;

create policy academic_institutions_public_read on public.academic_institutions for select to anon, authenticated using (status = 'published');
create policy academic_campuses_public_read on public.academic_campuses for select to anon, authenticated using (status = 'published' and exists (select 1 from public.academic_institutions i where i.id = institution_id and i.status = 'published'));
create policy academic_departments_public_read on public.academic_departments for select to anon, authenticated using (status = 'published' and exists (select 1 from public.academic_institutions i where i.id = institution_id and i.status = 'published'));
create policy academic_disciplines_public_read on public.academic_disciplines for select to anon, authenticated using (status = 'published');
create policy academic_catalogs_public_read on public.academic_catalogs for select to anon, authenticated using (status = 'published' and exists (select 1 from public.academic_institutions i where i.id = institution_id and i.status = 'published'));
create policy academic_catalog_courses_public_read on public.academic_catalog_courses for select to anon, authenticated using (status = 'published' and exists (select 1 from public.academic_catalogs c join public.academic_institutions i on i.id = c.institution_id where c.id = catalog_id and c.status = 'published' and i.status = 'published'));
create policy library_publications_public_read on public.library_publications for select to anon, authenticated using (status = 'published');
create policy library_editions_public_read on public.library_editions for select to anon, authenticated using (status = 'published' and exists (select 1 from public.library_publications p where p.id = publication_id and p.status = 'published'));
create policy library_nodes_public_read on public.library_content_nodes for select to anon, authenticated using (exists (select 1 from public.library_editions e join public.library_publications p on p.id = e.publication_id where e.id = edition_id and e.status = 'published' and p.status = 'published'));
create policy library_passages_public_read on public.library_passages for select to anon, authenticated using (status = 'published' and exists (select 1 from public.library_editions e join public.library_publications p on p.id = e.publication_id where e.id = edition_id and e.status = 'published' and p.status = 'published'));
create policy library_assets_public_read on public.library_assets for select to anon, authenticated using (status = 'published' and access_level = 'public' and storage_bucket = 'library-public' and exists (select 1 from public.library_editions e join public.library_publications p on p.id = e.publication_id where e.id = edition_id and e.status = 'published' and p.status = 'published'));

grant usage on schema public to anon, authenticated, service_role;
grant select on public.academic_institutions, public.academic_campuses, public.academic_departments, public.academic_disciplines, public.academic_catalogs, public.academic_catalog_courses, public.library_publications, public.library_editions, public.library_content_nodes, public.library_passages, public.library_assets to anon, authenticated;
grant all on public.source_records, public.academic_institutions, public.academic_campuses, public.academic_departments, public.academic_disciplines, public.academic_catalogs, public.academic_catalog_courses, public.library_publications, public.library_editions, public.library_content_nodes, public.library_passages, public.library_assets to service_role;
revoke select on public.source_records from anon, authenticated, public;

create or replace function public.search_library(
  p_query text,
  p_publication_id text default null,
  p_edition_id text default null,
  p_include_historical boolean default false,
  p_result_limit integer default 20,
  p_result_offset integer default 0
)
returns table (publication jsonb, edition jsonb, node jsonb, passage jsonb, score real, snippet text)
language plpgsql stable
set search_path = pg_catalog, public
as $$
declare
  v_query text := trim(coalesce(p_query, ''));
  v_english_query tsquery;
  v_simple_query tsquery;
begin
  if char_length(v_query) > 200 then raise exception using errcode = '22023', message = 'Search query exceeds 200 characters.'; end if;
  if p_result_limit < 1 or p_result_limit > 100 or p_result_offset < 0 then raise exception using errcode = '22023', message = 'Search pagination is out of range.'; end if;
  if v_query = '' then return; end if;
  v_english_query := websearch_to_tsquery('english'::regconfig, v_query);
  v_simple_query := websearch_to_tsquery('simple'::regconfig, v_query);

  return query
  with candidates as (
    select p.id as passage_id, e.id as edition_id, n.id as node_id,
      greatest(
        ts_rank_cd(p.search_document, v_english_query),
        ts_rank_cd(p.search_document, v_simple_query),
        ts_rank_cd(n.search_document, v_english_query) * 0.9,
        ts_rank_cd(n.search_document, v_simple_query) * 0.9,
        ts_rank_cd(pub.search_document, v_english_query) * 0.75,
        ts_rank_cd(pub.search_document, v_simple_query) * 0.75
      )::real as match_score,
      case when p.search_document @@ v_english_query
        then ts_headline('english'::regconfig, p.passage_text, v_english_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
        else ts_headline('simple'::regconfig, p.passage_text, v_simple_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
      end as result_snippet,
      p.source_page
    from public.library_passages p
    join public.library_editions e on e.id = p.edition_id
    join public.library_publications pub on pub.id = e.publication_id
    join public.library_content_nodes n on n.id = p.content_node_id and n.edition_id = p.edition_id
    where p.status = 'published' and e.status = 'published' and pub.status = 'published'
      and (p_publication_id is null or pub.id = p_publication_id)
      and (p_edition_id is null or e.id = p_edition_id)
      and (p_include_historical or p_edition_id is not null or e.is_current)
      and (p.search_document @@ v_english_query or p.search_document @@ v_simple_query or n.search_document @@ v_english_query or n.search_document @@ v_simple_query or pub.search_document @@ v_english_query or pub.search_document @@ v_simple_query)
  )
  select to_jsonb(pub) - 'search_document', to_jsonb(e), to_jsonb(n) - 'search_document', to_jsonb(p) - 'search_document', c.match_score, c.result_snippet
  from candidates c
  join public.library_passages p on p.id = c.passage_id
  join public.library_editions e on e.id = c.edition_id
  join public.library_publications pub on pub.id = e.publication_id
  join public.library_content_nodes n on n.id = c.node_id
  order by c.match_score desc, c.source_page asc nulls last, p.id
  limit p_result_limit offset p_result_offset;
end;
$$;

-- This function is SECURITY INVOKER (the default): underlying SELECT grants and RLS still apply.
revoke all on function public.search_library(text, text, text, boolean, integer, integer) from public;
grant execute on function public.search_library(text, text, text, boolean, integer, integer) to anon, authenticated;

-- Keep public schema exposure explicit. No public/authenticated write grants or write policies exist.
revoke insert, update, delete, truncate, references, trigger on public.source_records, public.academic_institutions, public.academic_campuses, public.academic_departments, public.academic_disciplines, public.academic_catalogs, public.academic_catalog_courses, public.library_publications, public.library_editions, public.library_content_nodes, public.library_passages, public.library_assets from anon, authenticated, public;
