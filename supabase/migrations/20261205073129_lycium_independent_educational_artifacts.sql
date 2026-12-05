-- Independent, versioned Slideshow and Assessment artifacts.
-- Drafts are mutable and owner-only; published revisions are append-only.
create table public.lycium_educational_artifacts (
  id text primary key check (length(btrim(id)) between 1 and 180),
  artifact_type text not null check (artifact_type in ('slideshow', 'assessment')),
  owner_user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 240),
  description text not null default '',
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  source_references jsonb not null default '[]'::jsonb check (jsonb_typeof(source_references) = 'array'),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  published_revision integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lycium_educational_artifact_drafts (
  artifact_id text primary key references public.lycium_educational_artifacts(id) on delete cascade,
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  draft_revision integer not null default 0 check (draft_revision >= 0),
  updated_at timestamptz not null default now()
);

create table public.lycium_educational_artifact_versions (
  artifact_id text not null references public.lycium_educational_artifacts(id) on delete restrict,
  revision integer not null check (revision > 0),
  document jsonb not null check (jsonb_typeof(document) = 'object'),
  source_references jsonb not null default '[]'::jsonb check (jsonb_typeof(source_references) = 'array'),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  published_at timestamptz not null default now(),
  published_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
  primary key (artifact_id, revision)
);

create index lycium_educational_artifacts_owner_updated_idx
  on public.lycium_educational_artifacts(owner_user_id, updated_at desc);
create index lycium_educational_artifacts_public_idx
  on public.lycium_educational_artifacts(artifact_type, updated_at desc)
  where visibility = 'public' and published_revision is not null;

alter table public.lycium_educational_artifacts enable row level security;
alter table public.lycium_educational_artifact_drafts enable row level security;
alter table public.lycium_educational_artifact_versions enable row level security;

create policy lycium_educational_artifacts_read on public.lycium_educational_artifacts
  for select to anon, authenticated
  using (
    owner_user_id = (select auth.uid())
    or (visibility = 'public' and published_revision is not null)
  );
create policy lycium_educational_artifacts_owner_insert on public.lycium_educational_artifacts
  for insert to authenticated
  with check (owner_user_id = (select auth.uid()));
create policy lycium_educational_artifacts_owner_update on public.lycium_educational_artifacts
  for update to authenticated
  using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));

create policy lycium_educational_artifact_drafts_owner_read on public.lycium_educational_artifact_drafts
  for select to authenticated
  using (exists (
    select 1 from public.lycium_educational_artifacts a
    where a.id = artifact_id and a.owner_user_id = (select auth.uid())
  ));
create policy lycium_educational_artifact_drafts_owner_insert on public.lycium_educational_artifact_drafts
  for insert to authenticated
  with check (exists (
    select 1 from public.lycium_educational_artifacts a
    where a.id = artifact_id and a.owner_user_id = (select auth.uid())
  ));
create policy lycium_educational_artifact_drafts_owner_update on public.lycium_educational_artifact_drafts
  for update to authenticated
  using (exists (
    select 1 from public.lycium_educational_artifacts a
    where a.id = artifact_id and a.owner_user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.lycium_educational_artifacts a
    where a.id = artifact_id and a.owner_user_id = (select auth.uid())
  ));

create policy lycium_educational_artifact_versions_read on public.lycium_educational_artifact_versions
  for select to anon, authenticated
  using (exists (
    select 1 from public.lycium_educational_artifacts a
    where a.id = artifact_id
      and (a.owner_user_id = (select auth.uid()) or a.visibility = 'public')
  ));
create policy lycium_educational_artifact_versions_owner_insert on public.lycium_educational_artifact_versions
  for insert to authenticated
  with check (exists (
    select 1 from public.lycium_educational_artifacts a
    where a.id = artifact_id and a.owner_user_id = (select auth.uid())
  ));

grant select (id, artifact_type, title, description, visibility, source_references, metadata, published_revision, created_at, updated_at)
  on public.lycium_educational_artifacts to anon;
grant select (id, artifact_type, title, description, visibility, source_references, metadata, published_revision, created_at, updated_at)
  on public.lycium_educational_artifacts to authenticated;
grant select (artifact_id, revision, document, source_references, metadata, published_at)
  on public.lycium_educational_artifact_versions to anon, authenticated;
grant insert (id, artifact_type, title, description, visibility, source_references, metadata)
  on public.lycium_educational_artifacts to authenticated;
grant update (title, description, visibility, source_references, metadata, published_revision, updated_at)
  on public.lycium_educational_artifacts to authenticated;
grant select, insert, update on public.lycium_educational_artifact_drafts to authenticated;
grant insert (artifact_id, revision, document, source_references, metadata)
  on public.lycium_educational_artifact_versions to authenticated;
grant all on public.lycium_educational_artifacts,
  public.lycium_educational_artifact_drafts,
  public.lycium_educational_artifact_versions to service_role;
revoke delete, truncate, references, trigger on public.lycium_educational_artifacts,
  public.lycium_educational_artifact_drafts,
  public.lycium_educational_artifact_versions from anon, authenticated, public;

create or replace function public.save_lycium_educational_artifact_draft(
  p_id text,
  p_artifact_type text,
  p_title text,
  p_description text,
  p_document jsonb,
  p_source_references jsonb default '[]'::jsonb,
  p_metadata jsonb default '{}'::jsonb
) returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_revision integer;
begin
  if auth.uid() is null then raise exception 'Authentication is required'; end if;
  if p_artifact_type not in ('slideshow', 'assessment') then raise exception 'Unsupported artifact type'; end if;
  if jsonb_typeof(p_document) <> 'object' then raise exception 'Artifact document must be an object'; end if;
  if jsonb_typeof(p_source_references) <> 'array' or jsonb_typeof(p_metadata) <> 'object' then
    raise exception 'Artifact source references or metadata have an invalid shape';
  end if;

  insert into public.lycium_educational_artifacts
    (id, artifact_type, title, description, source_references, metadata, updated_at)
  values
    (p_id, p_artifact_type, p_title, coalesce(p_description, ''), p_source_references, p_metadata, now())
  on conflict (id) do update set
    title = excluded.title,
    description = excluded.description,
    source_references = excluded.source_references,
    metadata = excluded.metadata,
    updated_at = now()
  where public.lycium_educational_artifacts.owner_user_id = auth.uid()
    and public.lycium_educational_artifacts.artifact_type = excluded.artifact_type;

  if not found then raise exception 'Artifact does not exist or is not owned by this account'; end if;

  insert into public.lycium_educational_artifact_drafts (artifact_id, document, draft_revision, updated_at)
  values (p_id, p_document, 0, now())
  on conflict (artifact_id) do update set
    document = excluded.document,
    draft_revision = public.lycium_educational_artifact_drafts.draft_revision + 1,
    updated_at = now()
  returning draft_revision into v_revision;
  return v_revision;
end;
$$;

create or replace function public.publish_lycium_educational_artifact(
  p_id text,
  p_visibility text default 'public'
) returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_artifact public.lycium_educational_artifacts%rowtype;
  v_document jsonb;
  v_source_references jsonb;
  v_metadata jsonb;
  v_revision integer;
begin
  if auth.uid() is null then raise exception 'Authentication is required'; end if;
  if p_visibility not in ('public', 'private') then raise exception 'Visibility must be public or private'; end if;
  select * into v_artifact from public.lycium_educational_artifacts
    where id = p_id and owner_user_id = auth.uid() for update;
  if not found then raise exception 'Artifact does not exist or is not owned by this account'; end if;
  select document into v_document from public.lycium_educational_artifact_drafts where artifact_id = p_id;
  if not found then raise exception 'Artifact has no saved draft'; end if;
  v_revision := coalesce((select max(revision) from public.lycium_educational_artifact_versions where artifact_id = p_id), 0) + 1;
  v_source_references := v_artifact.source_references;
  v_metadata := v_artifact.metadata;
  insert into public.lycium_educational_artifact_versions
    (artifact_id, revision, document, source_references, metadata)
  values (p_id, v_revision, v_document, v_source_references, v_metadata);
  update public.lycium_educational_artifacts
    set published_revision = v_revision, visibility = p_visibility, updated_at = now()
    where id = p_id and owner_user_id = auth.uid();
  return v_revision;
end;
$$;

revoke all on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb) to authenticated;
revoke all on function public.publish_lycium_educational_artifact(text, text) from public, anon;
grant execute on function public.publish_lycium_educational_artifact(text, text) to authenticated;

create or replace function public.list_my_lycium_educational_artifacts()
returns table (
  id text,
  artifact_type text,
  title text,
  description text,
  visibility text,
  source_references jsonb,
  metadata jsonb,
  published_revision integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security invoker
set search_path = public, pg_temp
as $$
  select a.id, a.artifact_type, a.title, a.description, a.visibility,
    a.source_references, a.metadata, a.published_revision, a.created_at, a.updated_at
  from public.lycium_educational_artifacts a
  where a.owner_user_id = (select auth.uid())
  order by a.updated_at desc;
$$;
revoke all on function public.list_my_lycium_educational_artifacts() from public, anon;
grant execute on function public.list_my_lycium_educational_artifacts() to authenticated;
