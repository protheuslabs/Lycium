create or replace function public.search_library(
  p_query text,
  p_publication_id text default null,
  p_edition_id text default null,
  p_include_historical boolean default false,
  p_result_limit integer default 20,
  p_result_offset integer default 0
)
returns table (publication jsonb, edition jsonb, node jsonb, passage jsonb, score real, snippet text)
language plpgsql stable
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
  with eligible_publications as materialized (
    select p.id
    from public.library_publications p
    where p.status = 'published'
      and (p_publication_id is null or p.id = p_publication_id)
  ), eligible_editions as materialized (
    select e.id, e.publication_id
    from public.library_editions e
    join eligible_publications p on p.id = e.publication_id
    where e.status = 'published'
      and (p_edition_id is null or e.id = p_edition_id)
      and (p_include_historical or p_edition_id is not null or e.is_current)
  ), passage_matches as (
    select p.id as passage_id, p.edition_id, p.content_node_id as node_id,
      greatest(ts_rank_cd(p.search_document, v_english_query), ts_rank_cd(p.search_document, v_simple_query))::real as match_score
    from public.library_passages p
    join eligible_editions e on e.id = p.edition_id
    where p.status = 'published'
      and (p.search_document @@ v_english_query or p.search_document @@ v_simple_query)
  ), node_matches as (
    select distinct on (n.id)
      p.id as passage_id, p.edition_id, p.content_node_id as node_id,
      (greatest(ts_rank_cd(n.search_document, v_english_query), ts_rank_cd(n.search_document, v_simple_query)) * 0.9)::real as match_score
    from public.library_content_nodes n
    join eligible_editions e on e.id = n.edition_id
    join public.library_passages p on p.edition_id = n.edition_id and p.content_node_id = n.id
    where p.status = 'published'
      and (n.search_document @@ v_english_query or n.search_document @@ v_simple_query)
    order by n.id, p.source_page asc nulls last, p.id
  ), publication_matches as (
    select distinct on (e.id)
      p.id as passage_id, p.edition_id, p.content_node_id as node_id,
      (greatest(ts_rank_cd(pub.search_document, v_english_query), ts_rank_cd(pub.search_document, v_simple_query)) * 0.75)::real as match_score
    from public.library_publications pub
    join eligible_publications ep on ep.id = pub.id
    join eligible_editions e on e.publication_id = pub.id
    join public.library_passages p on p.edition_id = e.id and p.status = 'published'
    where pub.search_document @@ v_english_query or pub.search_document @@ v_simple_query
    order by e.id, p.source_page asc nulls last, p.id
  ), candidate_matches as (
    select * from passage_matches
    union all select * from node_matches
    union all select * from publication_matches
  ), deduplicated as (
    select c.passage_id, c.edition_id, c.node_id, max(c.match_score)::real as match_score
    from candidate_matches c
    group by c.passage_id, c.edition_id, c.node_id
  ), selected as (
    select c.passage_id, c.edition_id, c.node_id, c.match_score, p.source_page
    from deduplicated c
    join public.library_passages p on p.id = c.passage_id
    order by c.match_score desc, p.source_page asc nulls last, p.id
    limit p_result_limit offset p_result_offset
  )
  select to_jsonb(pub) - 'search_document', to_jsonb(e), to_jsonb(n) - 'search_document', to_jsonb(p) - 'search_document', s.match_score,
    case when p.search_document @@ v_english_query
      then ts_headline('english'::regconfig, p.passage_text, v_english_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
      else ts_headline('simple'::regconfig, p.passage_text, v_simple_query, 'StartSel=LYCIUM_HL_START,StopSel=LYCIUM_HL_END,MaxFragments=1,MaxWords=34,MinWords=12')
    end
  from selected s
  join public.library_passages p on p.id = s.passage_id
  join public.library_editions e on e.id = s.edition_id
  join public.library_publications pub on pub.id = e.publication_id
  join public.library_content_nodes n on n.id = s.node_id
  order by s.match_score desc, s.source_page asc nulls last, s.passage_id;
end;
$$;

-- Preserve the original SECURITY INVOKER boundary and public execute grants.
revoke all on function public.search_library(text, text, text, boolean, integer, integer) from public;
grant execute on function public.search_library(text, text, text, boolean, integer, integer) to anon, authenticated;
