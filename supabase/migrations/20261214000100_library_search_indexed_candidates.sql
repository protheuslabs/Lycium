-- Keep public passage search within the hosted API statement timeout.
-- Search each indexed document class independently so Postgres can use its GIN
-- index instead of scanning passages for an OR across passage/node/publication.
create or replace function public.search_library(
  p_query text,
  p_publication_id text default null,
  p_edition_id text default null,
  p_include_historical boolean default false,
  p_result_limit integer default 20,
  p_result_offset integer default 0
)
returns table (publication jsonb, edition jsonb, node jsonb, passage jsonb, score real, snippet text)
language plpgsql stable security definer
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
  with passage_candidates as (
    select p.id as passage_id,
      greatest(ts_rank_cd(p.search_document, v_english_query), ts_rank_cd(p.search_document, v_simple_query))::real as match_score,
      case when p.search_document @@ v_english_query
        then ts_headline('english'::regconfig, p.passage_text, v_english_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
        else ts_headline('simple'::regconfig, p.passage_text, v_simple_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
      end as result_snippet
    from public.library_passages p
    join public.library_editions e on e.id = p.edition_id
    join public.library_publications pub on pub.id = e.publication_id
    where p.status = 'published' and e.status = 'published' and pub.status = 'published'
      and (p_publication_id is null or pub.id = p_publication_id)
      and (p_edition_id is null or e.id = p_edition_id)
      and (p_include_historical or p_edition_id is not null or e.is_current)
      and (p.search_document @@ v_english_query or p.search_document @@ v_simple_query)
    order by match_score desc, p.source_page asc nulls last, p.id
    limit 500
  ), node_candidates as (
    select p.id as passage_id,
      (greatest(ts_rank_cd(n.search_document, v_english_query), ts_rank_cd(n.search_document, v_simple_query)) * 0.9)::real as match_score,
      case when p.search_document @@ v_english_query
        then ts_headline('english'::regconfig, p.passage_text, v_english_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
        else ts_headline('simple'::regconfig, p.passage_text, v_simple_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
      end as result_snippet
    from public.library_content_nodes n
    join public.library_passages p on p.content_node_id = n.id and p.edition_id = n.edition_id and p.status = 'published'
    join public.library_editions e on e.id = n.edition_id
    join public.library_publications pub on pub.id = e.publication_id
    where e.status = 'published' and pub.status = 'published'
      and (p_publication_id is null or pub.id = p_publication_id)
      and (p_edition_id is null or e.id = p_edition_id)
      and (p_include_historical or p_edition_id is not null or e.is_current)
      and (n.search_document @@ v_english_query or n.search_document @@ v_simple_query)
    order by match_score desc, p.source_page asc nulls last, p.id
    limit 500
  ), publication_candidates as (
    select p.id as passage_id,
      (greatest(ts_rank_cd(pub.search_document, v_english_query), ts_rank_cd(pub.search_document, v_simple_query)) * 0.75)::real as match_score,
      case when p.search_document @@ v_english_query
        then ts_headline('english'::regconfig, p.passage_text, v_english_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
        else ts_headline('simple'::regconfig, p.passage_text, v_simple_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
      end as result_snippet
    from public.library_publications pub
    join public.library_editions e on e.publication_id = pub.id and e.status = 'published'
    join public.library_passages p on p.edition_id = e.id and p.status = 'published'
    where pub.status = 'published'
      and (p_publication_id is null or pub.id = p_publication_id)
      and (p_edition_id is null or e.id = p_edition_id)
      and (p_include_historical or p_edition_id is not null or e.is_current)
      and (pub.search_document @@ v_english_query or pub.search_document @@ v_simple_query)
    order by match_score desc, p.source_page asc nulls last, p.id
    limit 500
  ), candidates as (
    select * from passage_candidates
    union all select * from node_candidates
    union all select * from publication_candidates
  ), best_passages as (
    select distinct on (c.passage_id) c.passage_id, c.match_score, c.result_snippet
    from candidates c
    order by c.passage_id, c.match_score desc
  )
  select to_jsonb(pub) - 'search_document', to_jsonb(e), to_jsonb(n) - 'search_document', to_jsonb(p) - 'search_document', c.match_score, c.result_snippet
  from best_passages c
  join public.library_passages p on p.id = c.passage_id
  join public.library_editions e on e.id = p.edition_id
  join public.library_publications pub on pub.id = e.publication_id
  join public.library_content_nodes n on n.id = p.content_node_id and n.edition_id = p.edition_id
  order by c.match_score desc, p.source_page asc nulls last, p.id
  limit p_result_limit offset p_result_offset;
end;
$$;

revoke all on function public.search_library(text, text, text, boolean, integer, integer) from public;
grant execute on function public.search_library(text, text, text, boolean, integer, integer) to anon, authenticated;
