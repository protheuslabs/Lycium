begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

insert into public.source_records (id, source_kind, source_url, status)
values
  ('test-source-public', 'repository', 'https://example.test/public', 'published'),
  ('test-source-draft', 'repository', 'https://example.test/draft', 'draft');

insert into public.library_publications (id, title, authors, publisher, subjects, language, source_url, source_record_id, license, status)
values
  ('test-public-book', 'Public Chemistry', array['A. Author'], 'Test Press', array['Chemistry'], 'en', 'https://example.test/public', 'test-source-public', '{"identifier":"CC-BY-4.0","name":"CC BY 4.0","attribution":"Test Press"}', 'published'),
  ('test-draft-book', 'Draft Chemistry', array['A. Author'], 'Test Press', array['Chemistry'], 'en', 'https://example.test/draft', 'test-source-draft', '{"identifier":"CC-BY-4.0","name":"CC BY 4.0","attribution":"Test Press"}', 'draft');

insert into public.library_editions (id, publication_id, version, source_url, source_record_id, status, is_current)
values
  ('test-public-edition', 'test-public-book', '1', 'https://example.test/public', 'test-source-public', 'published', true),
  ('test-next-edition', 'test-public-book', '2', 'https://example.test/public-v2', 'test-source-public', 'published', false),
  ('test-draft-edition', 'test-draft-book', '1', 'https://example.test/draft', 'test-source-draft', 'draft', true);

insert into public.library_content_nodes (id, edition_id, parent_node_id, stable_anchor, title, kind, sort_order, source_url, blocks)
values
  ('test-public-node', 'test-public-edition', null, 'chemistry', 'Limiting Reactants', 'chapter', 0, 'https://example.test/public', '[{"id":"p1","type":"paragraph","text":"A limiting reactant determines the theoretical yield."}]'),
  ('test-draft-node', 'test-draft-edition', null, 'private', 'Private Content', 'chapter', 0, 'https://example.test/draft', '[]');

insert into public.library_passages (id, edition_id, content_node_id, stable_anchor, passage_text, source_page, source_url, attribution, license, status)
values
  ('test-public-passage', 'test-public-edition', 'test-public-node', 'chemistry', 'The limiting reactant determines theoretical yield.', 12, 'https://example.test/public', 'Test Press', '{"identifier":"CC-BY-4.0","attribution":"Test Press"}', 'published'),
  ('test-public-passage-2', 'test-public-edition', 'test-public-node', 'chemistry-follow-up', 'A second paragraph about stoichiometric ratios.', 13, 'https://example.test/public', 'Test Press', '{"identifier":"CC-BY-4.0","attribution":"Test Press"}', 'published'),
  ('test-draft-passage', 'test-draft-edition', 'test-draft-node', 'private', 'Private atom content.', 2, 'https://example.test/draft', 'Test Press', '{"identifier":"CC-BY-4.0","attribution":"Test Press"}', 'draft');

insert into public.library_assets (id, edition_id, content_node_id, asset_kind, storage_bucket, storage_path, external_url, media_type, content_sha256, file_size_bytes, attribution, license, access_level, status)
values
  ('test-public-asset', 'test-public-edition', 'test-public-node', 'figure', 'library-public', 'test/public.png', null, 'image/png', repeat('a', 64), 256, 'Test Press', '{"identifier":"CC-BY-4.0","attribution":"Test Press"}', 'public', 'published'),
  ('test-private-asset', 'test-draft-edition', 'test-draft-node', 'original-document', 'library-private', 'test/private.pdf', null, 'application/pdf', repeat('b', 64), 512, 'Test Press', '{"identifier":"CC-BY-4.0","attribution":"Test Press"}', 'restricted', 'draft'),
  ('test-external-original', 'test-public-edition', null, 'original-document', null, null, 'https://example.test/book.pdf', 'application/pdf', null, 4096, 'Test Press', '{"identifier":"CC-BY-4.0","attribution":"Test Press"}', 'public', 'published');

set local role anon;
select is((select count(*) from public.library_publications), 1::bigint, 'public users see only published publications');
select is((select count(*) from public.library_editions), 1::bigint, 'public users see only published editions');
select is((select count(*) from public.library_content_nodes), 1::bigint, 'public users see only published document nodes');
select is((select count(*) from public.library_passages), 2::bigint, 'public users cannot read draft passages');
select is((select count(*) from public.library_assets), 2::bigint, 'public users see licensed Storage and external assets');
select is((select external_url from public.library_assets where id = 'test-external-original'), 'https://example.test/book.pdf', 'public external asset retains its source URL');
select throws_ok($$select * from public.source_records$$, '42501', null, 'raw source records remain server-side');
select is((select count(*) from public.search_library('limiting reactant', null, null, false, 10, 0)), 1::bigint, 'full-text search returns the correct public edition passage');
select is((select count(*) from public.search_library('private atom', null, null, true, 10, 0)), 0::bigint, 'search does not leak draft content');
select is((select count(*) from public.search_library('Public Chemistry', null, null, false, 10, 0)), 1::bigint, 'publication title hits use one representative passage rather than fanning out');
select is((select count(*) from public.search_library('Author', null, null, false, 10, 0)), 1::bigint, 'author metadata is searchable');
select is((select count(*) from public.search_library('Limiting Reactants', 'test-public-book', null, false, 10, 0)), 1::bigint, 'chapter and section titles are searchable within a publication');
select is((select count(*) from public.search_library('limiting reactant', 'test-public-book', 'test-public-edition', false, 10, 0)), 1::bigint, 'multiword within-edition search preserves its passage');
select is((select count(*) from public.search_library('   ', null, null, false, 10, 0)), 0::bigint, 'empty searches return no rows');
select is((select count(*) from public.search_library('no-such-chemistry-term', null, null, false, 10, 0)), 0::bigint, 'unmatched searches return no rows');
select is((select source_page from public.search_library('limiting reactant', null, null, false, 10, 0) limit 1), 12, 'search result retains its source page');
select throws_ok($$select * from public.search_library(repeat('x', 201), null, null, false, 10, 0)$$, '22023', null, 'overlong search queries are rejected');
select throws_ok(
  $$insert into public.library_publications (id, title, publisher, source_url, license, status) values ('unauthorized-book', 'No', 'No', 'https://example.test', '{"identifier":"CC-BY-4.0","attribution":"No"}', 'published')$$,
  '42501', null, 'public users cannot insert Library publications'
);
select throws_ok($$update public.library_publications set title = 'Changed' where id = 'test-public-book'$$, '42501', null, 'public users cannot update Library publications');

reset role;
select throws_ok(
  $$insert into public.library_publications (id, title, publisher, source_url, license, status) values ('test-public-book', 'Duplicate', 'No', 'https://example.test', '{"identifier":"CC-BY-4.0","attribution":"No"}', 'draft')$$,
  '23505', null, 'stable publication IDs reject duplicate records'
);
select throws_ok(
  $$insert into public.library_editions (id, publication_id, version, source_url) values ('bad-edition', 'missing-publication', '1', 'https://example.test')$$,
  '23503', null, 'editions require a valid publication relationship'
);
select lives_ok($$select public.promote_library_edition('test-public-book', 'test-next-edition')$$, 'edition promotion succeeds');
select is((select count(*) from public.library_editions where publication_id = 'test-public-book' and is_current), 1::bigint, 'promotion leaves exactly one current edition');
select is((select id from public.library_editions where publication_id = 'test-public-book' and is_current), 'test-next-edition', 'promotion atomically selects the requested edition');
select is((select count(*) from public.academic_catalog_courses), 0::bigint, 'institution catalog records remain distinct from Lycium courses');

select * from finish();
rollback;
