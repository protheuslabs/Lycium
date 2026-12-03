-- Keep each draft revision and publication pointer change inside a single DB transaction.
create or replace function public.save_lycium_course_draft(
  p_course_id text,
  p_title text,
  p_short_description text,
  p_discipline text,
  p_academic_level text,
  p_document jsonb,
  p_validation jsonb
) returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_owner uuid := auth.uid();
  v_version integer;
  v_service boolean := coalesce(auth.role(), '') = 'service_role';
begin
  if not v_service and v_owner is null then
    raise exception 'An authenticated course owner is required.' using errcode = '42501';
  end if;
  if p_course_id is null or length(trim(p_course_id)) = 0
    or p_title is null or length(trim(p_title)) = 0
    or jsonb_typeof(p_document) is distinct from 'object'
    or jsonb_typeof(p_validation) is distinct from 'object'
    or p_validation->>'valid' is distinct from 'true' then
    raise exception 'Course identity, title, document, and successful validation are required.' using errcode = '22023';
  end if;

  if v_service then
    insert into public.lycium_courses(id,title,short_description,discipline,academic_level,status)
    values(p_course_id,trim(p_title),coalesce(p_short_description,''),p_discipline,p_academic_level,'draft')
    on conflict(id) do update set title=excluded.title, short_description=excluded.short_description,
      discipline=excluded.discipline, academic_level=excluded.academic_level, updated_at=now()
    where public.lycium_courses.status='draft';
  else
    insert into public.lycium_courses(id,title,short_description,discipline,academic_level,owner_user_id,status)
    values(p_course_id,trim(p_title),coalesce(p_short_description,''),p_discipline,p_academic_level,v_owner,'draft')
    on conflict(id) do update set title=excluded.title, short_description=excluded.short_description,
      discipline=excluded.discipline, academic_level=excluded.academic_level, updated_at=now()
    where public.lycium_courses.owner_user_id=v_owner and public.lycium_courses.status='draft';
  end if;

  if not found then
    raise exception 'Draft is not writable by this user or has already been published.' using errcode = '42501';
  end if;
  perform 1 from public.lycium_courses where id=p_course_id for update;
  select coalesce(max(version),0)+1 into v_version from public.lycium_course_versions where course_id=p_course_id;
  insert into public.lycium_course_versions(course_id,version,document,validation,created_by)
  values(p_course_id,v_version,p_document,p_validation,v_owner);
  return jsonb_build_object('course_id',p_course_id,'version',v_version,'status','draft');
end;
$$;

revoke all on function public.save_lycium_course_draft(text,text,text,text,text,jsonb,jsonb) from public, anon;
grant execute on function public.save_lycium_course_draft(text,text,text,text,text,jsonb,jsonb) to authenticated, service_role;

create or replace function public.publish_lycium_course(p_course_id text, p_version integer)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_validation jsonb;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Publishing requires the trusted course publishing workflow.' using errcode = '42501';
  end if;
  select validation into v_validation from public.lycium_course_versions
    where course_id=p_course_id and version=p_version for update;
  if not found or v_validation->>'valid' <> 'true' then
    raise exception 'The requested course version is missing or was not validated.' using errcode = '22023';
  end if;
  update public.lycium_courses set status='published', published_version=p_version, updated_at=now()
    where id=p_course_id;
  if not found then raise exception 'Course does not exist.' using errcode = 'P0002'; end if;
  return jsonb_build_object('course_id',p_course_id,'published_version',p_version,'status','published');
end;
$$;

revoke all on function public.publish_lycium_course(text,integer) from public, anon, authenticated;
grant execute on function public.publish_lycium_course(text,integer) to service_role;
