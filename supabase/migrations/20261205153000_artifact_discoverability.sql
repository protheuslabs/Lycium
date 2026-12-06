-- Public access through an exact course reference is separate from inclusion
-- in a future independent artifact catalog. New artifacts are not discoverable.
alter table public.lycium_educational_artifacts
  add column discoverable boolean not null default false;

create index lycium_educational_artifacts_discoverable_idx
  on public.lycium_educational_artifacts(artifact_type, updated_at desc)
  where discoverable and visibility = 'public' and published_revision is not null;

grant select (discoverable) on public.lycium_educational_artifacts to anon, authenticated;

-- The new RPC parameter is required so the existing 7-argument function can
-- remain as a compatibility wrapper for already-open clients.
create or replace function public.save_lycium_educational_artifact_draft(
  p_id text,
  p_artifact_type text,
  p_title text,
  p_description text,
  p_document jsonb,
  p_source_references jsonb,
  p_metadata jsonb,
  p_discoverable boolean
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare v_revision integer;
begin
  if auth.uid() is null then raise exception 'Authentication is required'; end if;
  if p_artifact_type not in ('slideshow', 'assessment') then raise exception 'Unsupported artifact type'; end if;
  if jsonb_typeof(p_document) <> 'object' then raise exception 'Artifact document must be an object'; end if;
  if jsonb_typeof(p_source_references) <> 'array' or jsonb_typeof(p_metadata) <> 'object' then
    raise exception 'Artifact source references or metadata have an invalid shape';
  end if;
  insert into public.lycium_educational_artifacts
    (id, artifact_type, owner_user_id, title, description, source_references, metadata, discoverable, updated_at)
  values
    (p_id, p_artifact_type, auth.uid(), p_title, coalesce(p_description, ''), p_source_references, p_metadata, p_discoverable, now())
  on conflict (id) do update set
    title = excluded.title,
    description = excluded.description,
    source_references = excluded.source_references,
    metadata = excluded.metadata,
    discoverable = excluded.discoverable,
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

create or replace function public.save_lycium_educational_artifact_draft(
  p_id text,
  p_artifact_type text,
  p_title text,
  p_description text,
  p_document jsonb,
  p_source_references jsonb default '[]'::jsonb,
  p_metadata jsonb default '{}'::jsonb
) returns integer
language sql
security definer
set search_path = ''
as $$
  select public.save_lycium_educational_artifact_draft(
    p_id, p_artifact_type, p_title, p_description, p_document,
    p_source_references, p_metadata, false
  );
$$;

revoke all on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb, boolean) from public, anon;
grant execute on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb, boolean) to authenticated;
revoke all on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.save_lycium_educational_artifact_draft(text, text, text, text, jsonb, jsonb, jsonb) to authenticated;

-- Keep the existing RPC for already-open clients. The V2 shape adds the new
-- discoverability field without dropping a function that older clients use.
create function public.list_my_lycium_educational_artifacts_v2()
returns table (
  id text,
  artifact_type text,
  title text,
  description text,
  visibility text,
  discoverable boolean,
  source_references jsonb,
  metadata jsonb,
  published_revision integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = public, pg_temp
as $$
  select a.id, a.artifact_type, a.title, a.description, a.visibility, a.discoverable,
    a.source_references, a.metadata, a.published_revision, a.created_at, a.updated_at
  from public.lycium_educational_artifacts a
  where (select auth.uid()) is not null and a.owner_user_id = (select auth.uid())
  order by a.updated_at desc;
$$;
revoke all on function public.list_my_lycium_educational_artifacts_v2() from public, anon;
grant execute on function public.list_my_lycium_educational_artifacts_v2() to authenticated;

-- A course publication pins exact immutable artifact revisions. Reject a new
-- publication if any pinned artifact is absent, private, or of the wrong type.
create or replace function public.assert_lycium_course_artifact_references(p_document jsonb)
returns void
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_ref record;
begin
  for v_ref in
    select
      case b.value->>'type'
        when 'slideshow' then b.value->>'presentationRef'
        when 'assessmentActivity' then b.value->>'assessmentRef'
      end as artifact_id,
      case b.value->>'type'
        when 'slideshow' then b.value->>'presentationVersion'
        when 'assessmentActivity' then b.value->>'assessmentVersion'
      end as revision_text,
      case b.value->>'type'
        when 'slideshow' then 'slideshow'
        when 'assessmentActivity' then 'assessment'
      end as artifact_type
    from jsonb_array_elements(
      case when jsonb_typeof(p_document->'modules') = 'array' then p_document->'modules' else '[]'::jsonb end
    ) m(value)
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(m.value->'sections') = 'array' then m.value->'sections' else '[]'::jsonb end
    ) s(value)
    cross join lateral jsonb_array_elements(
      case when jsonb_typeof(s.value->'content') = 'array' then s.value->'content' else '[]'::jsonb end
    ) b(value)
    where b.value->>'type' in ('slideshow', 'assessmentActivity')
  loop
    if coalesce(v_ref.artifact_id, '') = '' or coalesce(v_ref.revision_text, '') !~ '^[1-9][0-9]*$' then
      raise exception 'Course artifact references must include an ID and positive exact revision.' using errcode = '22023';
    end if;
    if not exists (
      select 1
      from public.lycium_educational_artifacts a
      join public.lycium_educational_artifact_versions v on v.artifact_id = a.id
      where a.id = v_ref.artifact_id
        and a.artifact_type = v_ref.artifact_type
        and a.visibility = 'public'
        and a.published_revision >= v_ref.revision_text::integer
        and v.revision = v_ref.revision_text::integer
    ) then
      raise exception 'Course artifact reference % revision % is missing, unpublished, private, or has the wrong type.',
        v_ref.artifact_id, v_ref.revision_text using errcode = '22023';
    end if;
  end loop;
end;
$$;
revoke all on function public.assert_lycium_course_artifact_references(jsonb) from public, anon, authenticated;
grant execute on function public.assert_lycium_course_artifact_references(jsonb) to service_role;

create or replace function public.publish_lycium_course(p_course_id text, p_version integer)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_validation jsonb;
  v_document jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Publishing requires the trusted course publishing workflow.' using errcode = '42501';
  end if;
  select validation, document into v_validation, v_document from public.lycium_course_versions
    where course_id=p_course_id and version=p_version for update;
  if not found or v_validation->>'valid' <> 'true' then
    raise exception 'The requested course version is missing or was not validated.' using errcode = '22023';
  end if;
  perform public.assert_lycium_course_artifact_references(v_document);
  update public.lycium_courses set status='published', published_version=p_version, updated_at=now()
    where id=p_course_id;
  if not found then raise exception 'Course does not exist.' using errcode = 'P0002'; end if;
  return jsonb_build_object('course_id',p_course_id,'published_version',p_version,'status','published');
end;
$$;
revoke all on function public.publish_lycium_course(text,integer) from public, anon, authenticated;
grant execute on function public.publish_lycium_course(text,integer) to service_role;
