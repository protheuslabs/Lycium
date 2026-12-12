-- Permit public readers to discover external HTTPS assets. The backing asset
-- row must be published and belong to a published edition/publication.
drop policy library_assets_public_read on public.library_assets;

create policy library_assets_public_read
on public.library_assets
for select
to anon, authenticated
using (
  status = 'published'
  and access_level = 'public'
  and (
    storage_bucket = 'library-public'
    or (
      storage_bucket is null
      and storage_path is null
      and external_url ~ '^https://'
    )
  )
  and exists (
    select 1
    from public.library_editions e
    join public.library_publications p on p.id = e.publication_id
    where e.id = edition_id
      and e.status = 'published'
      and p.status = 'published'
  )
);
