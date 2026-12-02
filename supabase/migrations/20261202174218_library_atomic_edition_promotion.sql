create or replace function public.promote_library_edition(p_publication_id text, p_edition_id text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  perform 1
  from public.library_publications
  where id = p_publication_id
  for update;

  if not found then
    raise exception using errcode = '23503', message = 'Publication does not exist.';
  end if;

  if p_edition_id is not null and not exists (
    select 1
    from public.library_editions
    where id = p_edition_id
      and publication_id = p_publication_id
      and status = 'published'
  ) then
    raise exception using errcode = '23514', message = 'Current edition must be a published edition of the publication.';
  end if;

  update public.library_editions
  set is_current = false,
      updated_at = now()
  where publication_id = p_publication_id
    and is_current
    and (p_edition_id is null or id <> p_edition_id);

  if p_edition_id is not null then
    update public.library_editions
    set is_current = true,
        updated_at = now()
    where id = p_edition_id
      and publication_id = p_publication_id;
  end if;
end;
$$;

revoke all on function public.promote_library_edition(text, text) from public, anon, authenticated;
grant execute on function public.promote_library_edition(text, text) to service_role;
