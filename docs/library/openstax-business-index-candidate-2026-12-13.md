# OpenStax Introduction to Business Index Candidate

## Production baseline

Read-only audit of Supabase project `zajrnesqcvqcyudrhhkf` on 2026-12-13:

- 63 published publications, 68 published editions, and 83 published assets.
- 2 publications have a registered cover asset.
- 18,722 published passages across all editions.
- 3 current editions have published passages, with 6,231 passages on current editions.
- The current `openstax-intro-business-pdf` edition has no content nodes or published passages.

## Exact-edition evidence

- Publication: `openstax-intro-business` / *Introduction to Business*.
- Edition: `openstax-intro-business-pdf`, recorded as `Verified OpenStax PDF (46e718b187ba)`.
- Official PDF: <https://assets.openstax.org/oscms-prodcms/media/documents/IntroductionToBusiness-OP_8D04gAa.pdf>
- SHA-256: `46e718b187bad53055f60c74cc919acc411840c8531ef6033d6f21a7f1ba56b5`.
- Downloaded size: 55,198,256 bytes; PDF page count: 744.
- The downloaded file matches the recorded edition fingerprint prefix and the production import report's full hash.
- The exact PDF front matter and production source record identify CC BY 4.0 and commercial redistribution permission. OpenStax names, logos, and covers are excluded; this candidate adds no cover or PDF asset.
- The original PDF was downloaded temporarily for extraction only. It was not uploaded, and production storage was not changed.

## Search-index extraction

The existing `scripts/library/build_pdf_search_index.py` generated a temporary, page-attributed index from the exact PDF:

- 742 page passages across 391 PDF-outline content nodes.
- 742 of 744 pages indexed (99.73%); pages 1 and 2 were skipped by the extractor.
- 2,083,489 extracted characters.
- Representative page samples from the front matter, body, end matter, questions, and references were readable and retained page attribution.
- The extractor marks the result `review-required` and warns about possible PDF layout artifacts. This is an agent spot check, not human editorial approval or a claim of clean extraction throughout the full textbook.

## Import-path result

The existing `scripts/library/import_to_supabase.mjs` dry-run accepted a one-publication manifest using the generated content and search-index data:

- 1 publication and 1 edition.
- 391 content nodes and 742 searchable passages.
- 0 assets.
- No production apply was run. Current production has no content nodes for this edition, so both the nodes and their passages must be inserted together to preserve passage foreign-key relationships.

This is a verified candidate, not a published index. Do not promote it until the extraction review gate is resolved and the import is executed through the approved main-branch workflow. The candidate index and acquired PDF were temporary files and are not committed.

## Next gate

1. Review additional, stratified pages and inspect extraction around tables, figures, equations, and columns.
2. Confirm outline hierarchy and stable page anchors against the source PDF.
3. Resolve whether `review-required` remains the correct status or record a scoped agent review without implying human approval.
4. Use the authorized main-branch Library import path to publish nodes and passages together, then verify search results and exact page navigation in the hosted Reader.

## Reproducibility check (2026-12-13)

The official PDF was fetched again to a temporary local path and independently checked before extraction:

- SHA-256 remained `46e718b187bad53055f60c74cc919acc411840c8531ef6033d6f21a7f1ba56b5`.
- `pdfinfo` reported 744 pages, letter-size pages, PDF 1.6, and 55,198,256 bytes.
- The existing pypdf index builder completed again with 742 page passages across 391 outline nodes and 99.7% page coverage.

This verifies that the existing extraction command can reproducibly process the exact edition. It does not by itself certify every page's layout fidelity or authorize a production write. The rerun output and PDF remain temporary; no database or managed-storage records were changed.

## Agent spot-check for text-only retrieval (2026-12-13)

A separate pypdf pass streamed from the official PDF URL found 744 physical pages, 742 nonempty text pages, two empty pages, zero replacement characters, and no exact duplicate nonempty pages. The median nonempty page contained 3,041 characters. Four sparse pages were identified: page 11 is a short contents entry, page 12 is a publisher availability notice, page 20 is the OpenStax availability notice, and page 744 is a short index continuation. Sampled body pages 159-162, 299-301, and 499-501 contained readable prose and page-local text.

This was an agent spot-check, not human editorial review and not a second extraction engine. Tables and figure captions flatten into linear page text; multi-page tables can continue over adjacent page passages. Therefore the candidate is suitable to advance for **page-attributed keyword retrieval with a disclosed layout limitation**, but it must not be represented as structured table/figure extraction. The original PDF remains the source of truth for those structures. Existing extraction review status and production records remain unchanged until the approved import workflow is run and the live search/page-anchor behavior is verified.
