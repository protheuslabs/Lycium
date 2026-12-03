alter table public.library_content_nodes
  add column if not exists source_page integer check (source_page is null or source_page > 0);
