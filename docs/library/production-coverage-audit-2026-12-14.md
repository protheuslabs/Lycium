# Library production coverage audit — 2026-12-14

Read-only audit of the connected production Supabase project `zajrnesqcvqcyudrhhkf`. Counts below are database state observed on 2026-12-14, not local fixtures or candidate manifests.

## Published catalog and document assets

| Measure | Observed value |
| --- | ---: |
| Published publications | 63 |
| Published editions | 68 |
| Published asset rows | 83 |
| Published original-document asset rows | 61 (60 external URLs, 1 managed object) |
| Published figure asset rows | 20 (managed) |
| Registered publication cover assets | 2 (both external URLs) |
| Objects in `library-public` storage bucket | 6 |
| Bytes in `library-public` bucket | 42,589,601 bytes (42.59 MB / 40.62 MiB) |

The asset rows' declared original-document sizes sum to 1,192,424,477 bytes; this is not managed storage usage because 60 original-document assets are external. Do not add this declared sum to the storage-bucket total.

## Passage indexing: current editions versus all published revisions

There are 18,722 published passage rows across published edition revisions. That total overstates the discoverable current corpus because it includes passage rows for editions that are no longer marked current.

Filtering to each publication's current, published edition yields:

| Publication | Current edition | Published passages | Pages with a page anchor | Edition page count |
| --- | --- | ---: | ---: | ---: |
| General Chemistry | LOUIS 2022 revision r4 | 3,724 | 757 | 779 |
| Chemistry (OpenStax) | 2015 original PDF r1 | 1,392 | 1,392 | 1,393 |
| MacEwan Open Textbook Authoring Guide | r2 | 1,115 | 0 | Not recorded |
| **Current corpus total** | **3 of 63 publications represented** | **6,231** | **2,149 page-anchored pages** | — |

The other 60 published publications have no passages in their current published edition. The MacEwan guide has passage text but no page anchors, so its passages cannot support dependable page navigation. The 12,491-row difference between the all-revisions and current-edition totals belongs to non-current edition revisions; it should not be reported as current discovery coverage.

## Cover rights and provenance findings

Both registered cover assets have per-edition provenance and are external rather than Supabase-hosted:

- *Bad Ideas About Writing*: exact PDF front matter identifies the cover photograph as public domain. The asset is a page-one rendering with a source-PDF checksum recorded in provenance.
- *Yet Another Introductory Number Theory Textbook*: the record ties the page-one rendering to the exact CC BY-SA 4.0 PDF and records its source checksum. The recorded evidence says there is no separate cover rights notice.

Do not infer that a book's license automatically licenses its cover. Open Book Publishers states that third-party image reuse requires permission unless the material is public domain or independently openly licensed: [OBP image permissions guidance](https://www.openbookpublishers.com/information-for-new-authors/images-and-audio-video-material). OpenStax states that its book covers and marks are excluded from the textbook content license: [OpenStax Introduction to Business attribution](https://openstax.org/books/introduction-business/pages/preface).

The production *Introduction to Game Theory* record says “2025 PDF edition,” while the author's currently published PDF front matter is dated January 12, 2026. Reconcile that exact edition before using its title page as a cover or replacing edition data: [author's edition page](https://nordstrommath.com/IntroGameTheoryText), [current PDF](https://nordstrommath.com/IGT2ndEd.pdf).

## Operational implications

1. Catalog reporting must distinguish passage rows across all published revisions from passage rows in current published editions.
2. Indexing priorities should target the 60 current publications with zero passages, while preserving edition identity and page anchors.
3. Keep original PDF delivery independent from text extraction and indexing status; all 63 publications remain catalog records regardless of index coverage.
4. Continue cover enrichment only when cover-specific rights, edition match, attribution, source identity, and stable asset provenance are recorded.
5. The current storage total is the bucket's object metadata total; it is not a full provider billing or quota report.

## Query basis

Read-only production queries grouped published records by table status and asset kind; grouped passage counts by publication/current published edition; listed the two non-null publication `cover_asset_id` records and their asset provenance; and summed `storage.objects.metadata->>'size'` for `library-public`. Passage counts are based on the `library_passages.status = 'published'` filter. No production records or storage objects were modified in this audit.
