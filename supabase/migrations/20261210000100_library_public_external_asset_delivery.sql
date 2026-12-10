-- Public external documents are discoverable Library assets but remain hosted
-- by their source providers. Public Storage assets still require library-public.
alter table public.library_assets
  drop constraint library_assets_check1;

alter table public.library_assets
  add constraint library_assets_public_delivery_check
  check (
    access_level <> 'public'
    or storage_bucket = 'library-public'
    or (
      storage_bucket is null
      and storage_path is null
      and external_url ~ '^https://'
    )
  );
