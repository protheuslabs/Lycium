-- Keep ownership checks inside narrow SECURITY DEFINER procedures so callers
-- never need direct SELECT access to owner or publisher UUIDs.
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
security definer
set search_path = public, pg_temp
as $$
declare v_revision integer;
begin
  if auth.uid() is null then raise exception 'Authentication is required'; end if;
  if p_artifact_type not in ('slideshow', 'assessment') then raise exception 'Unsupported artifact type'; end if;
  if jsonb_typeof(p_document) <> 'object' then raise exception 'Artifact document must be an object'; end if;
  if jsonb_typeof(p_source_references) <> 'array' or jsonb_typeof(p_metadata) <> 'object' then raise exception 'Artifact source references or metadata have an invalid shape'; end if;
  insert into public.lycium_educational_artifacts (id, artifact_type, owner_user_id, title, description, source_references, metadata, updated_at)
  values (p_id, p_artifact_type, auth.uid(), p_title, coalesce(p_description, ''), p_source_references, p_metadata, now())
  on conflict (id) do update set title = excluded.title, description = excluded.description, source_references = excluded.source_references, metadata = excluded.metadata, updated_at = now()
  where public.lycium_educational_artifacts.owner_user_id = auth.uid() and public.lycium_educational_artifacts.artifact_type = excluded.artifact_type;
  if not found then raise exception 'Artifact does not exist or is not owned by this account'; end if;
  insert into public.lycium_educational_artifact_drafts (artifact_id, document, draft_revision, updated_at) values (p_id, p_document, 0, now())
  on conflict (artifact_id) do update set document = excluded.document, draft_revision = public.lycium_educational_artifact_drafts.draft_revision + 1, updated_at = now()
  returning draft_revision into v_revision;
  return v_revision;
end;
$$;

create or replace function public.publish_lycium_educational_artifact(p_id text, p_visibility text default 'public')
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_artifact public.lycium_educational_artifacts%rowtype; v_document jsonb; v_revision integer;
begin
  if auth.uid() is null then raise exception 'Authentication is required'; end if;
  if p_visibility not in ('public', 'private') then raise exception 'Visibility must be public or private'; end if;
  select * into v_artifact from public.lycium_educational_artifacts where id = p_id and owner_user_id = auth.uid() for update;
  if not found then raise exception 'Artifact does not exist or is not owned by this account'; end if;
  select document into v_document from public.lycium_educational_artifact_drafts where artifact_id = p_id;
  if not found then raise exception 'Artifact has no saved draft'; end if;
  v_revision := coalesce((select max(revision) from public.lycium_educational_artifact_versions where artifact_id = p_id), 0) + 1;
  if v_artifact.artifact_type = 'assessment' then v_document := jsonb_set(v_document, '{revision}', to_jsonb(v_revision), true); end if;
  insert into public.lycium_educational_artifact_versions (artifact_id, revision, document, source_references, metadata)
  values (p_id, v_revision, v_document, v_artifact.source_references, v_artifact.metadata);
  update public.lycium_educational_artifacts set published_revision = v_revision, visibility = p_visibility, updated_at = now()
  where id = p_id and owner_user_id = auth.uid();
  return v_revision;
end;
$$;

create or replace function public.list_my_lycium_educational_artifacts()
returns table (id text, artifact_type text, title text, description text, visibility text, source_references jsonb, metadata jsonb, published_revision integer, created_at timestamptz, updated_at timestamptz)
language sql security definer set search_path = public, pg_temp as $$
  select a.id, a.artifact_type, a.title, a.description, a.visibility, a.source_references, a.metadata, a.published_revision, a.created_at, a.updated_at
  from public.lycium_educational_artifacts a where a.owner_user_id = auth.uid() order by a.updated_at desc;
$$;
revoke all on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb) to authenticated;
revoke all on function public.publish_lycium_educational_artifact(text, text) from public, anon;
grant execute on function public.publish_lycium_educational_artifact(text, text) to authenticated;
revoke all on function public.list_my_lycium_educational_artifacts() from public, anon;
grant execute on function public.list_my_lycium_educational_artifacts() to authenticated;
