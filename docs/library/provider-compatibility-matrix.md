# External publication provider compatibility

Audit date: 2026-12-10. This document distinguishes five independent states: discovery, licensing, basic browser retrieval, HTTP range capability, and rendering in Lycium's PDF.js viewer. A successful probe in one category does not imply success in another.

## Open Textbook Library batch of 100

| Check | Result |
| --- | ---: |
| Unique OTL candidates discovered | 100 |
| Records with direct `.pdf` URLs | 45 |
| Records without directly probeable PDF URLs | 55 |
| Direct URLs yielding a PDF signature | 1 |
| Direct URLs returning a valid partial response but without `Access-Control-Allow-Origin` | 29 |
| Direct URLs with a non-PDF response despite the advertised PDF URL | 15 |
| Browser-readable `Content-Range` observed | 0 |
| No-Range full-file retrieval verified | 1 |
| License-cleared OTL imports | 0 |

The 29 responses were not merely missing an exposed `Content-Range`. Both the range response and ordinary no-Range response lacked `Access-Control-Allow-Origin` for the deployed Lycium origin. Their HTTP status/partial-range behavior does not make them readable by cross-origin PDF.js. This is a basic CORS failure. The separate successful OTL record returned a valid PDF on a no-Range `200` with CORS permission, but its license remains unresolved, so it is not an import-approved publication.

License metadata across the 100 records: 72 records carry CC BY-NC-SA labels; 24 use broad Attribution/GNU labels whose exact license/version needs confirmation; 4 carry CC BY-ND. The latter groups are not treated as import-cleared based on a generic label. This is a license review status, not a delivery result.

### Why the other 55 lacked direct probeable PDFs

Representative authoritative-page review found that most of these records do have a route to a publication page, but the OTL field is a landing-page, wrapper, dead URL, or absent format rather than a direct PDF:

| Representative record | Resolution finding | Separate status |
| --- | --- | --- |
| Accounting in the Finance World (OTL 4) | OTL destination resolves to the LibreTexts book page; the site's full-book PDF control was visible, but the final direct file URL was not resolved in this audit. | Discovery resolved; delivery unverified; CC BY-NC-SA label requires policy review. |
| Communication for Business Success (OTL 8) | OTL destination resolves to the LibreTexts publication page; full-book PDF controls exist, but no direct asset was verified. | Discovery resolved; delivery unverified; CC BY-NC-SA 3.0 requires policy review. |
| Collaborative Statistics (OTL 11) | The listed OpenStax CNX `/general/cnx-404` URL is stale/dead. This is a metadata/URL-resolution failure, not a successful PDF. | Discovery exists; resolver failed; license label alone does not establish delivery. |
| Introduction to Physical Oceanography (OTL 20) | OTL points to a GitHub release page, not a PDF. The authoritative release exposes a named PDF asset, but that asset still requires a direct bounded browser-delivery probe. | Discovery resolved to official release; direct delivery not yet verified; release notes identify CC BY-NC-SA 4.0. |
| Book of Proof (OTL 7) | The author's page offers the book, but OTL's CC BY-ND label differs from the author's CC BY-NC-ND statement. | Licensing conflict; do not infer permission from either page without reconciliation. |
| A First Course in Linear Algebra (OTL 5) | OTL/AIM and author resources identify the publication, but the listed wrapper is not itself a verified direct PDF asset. | Discovery resolved; delivery needs a direct asset probe. |
| MIT Calculus (OTL 10) | OTL resolves to the official MIT OpenCourseWare textbook page, which offers the material; the OTL metadata path was not verified as a direct PDF response. | Discovery resolved; direct asset/browser response not verified; CC BY-NC-SA policy review. |

These examples show that the 55 are not all source-unavailable. Some are resolver gaps where an authoritative page exists; others have stale or misleading format URLs. They must remain unpublished candidates until the authoritative asset, license, and delivery behavior are independently verified.

## OpenStax delivery probes

Bounded probes sent a range request and a separate GET without `Range`, read only the first response chunk, then cancelled the stream. No PDF was saved or proxied through Lycium. Every entry below returned the expected `%PDF-` signature, `Access-Control-Allow-Origin: *`, and a full-file `200` response to the no-Range request. Range responses were `206`, but their range headers were not exposed to browser JavaScript.

| Title | Probe result | License evidence | Rendering |
| --- | --- | --- | --- |
| Precalculus | Full GET verified, 86,247,471 bytes | Individual title material states CC BY 4.0; verify current reuse policy before importing/embedding | Not tested in Lycium PDF.js |
| Introduction to Business | Full GET verified, 55,198,256 bytes | Individual title material states CC BY 4.0; verify current reuse policy | Not tested in Lycium PDF.js |
| Psychology 2e | Full GET verified, 57,739,919 bytes | Individual title material states CC BY 4.0; verify current reuse policy | Not tested in Lycium PDF.js |
| Chemistry | Full GET verified, 218,204,400 bytes | Individual title material states CC BY 4.0; verify current reuse policy | Not tested in Lycium PDF.js |
| Microeconomics 2e | Full GET verified, 33,969,709 bytes | Individual title material states CC BY 4.0; verify current reuse policy | Not tested in Lycium PDF.js |
| Macroeconomics 2e | Full GET verified, 39,011,342 bytes | Individual PDF states CC BY 4.0 | Not tested in Lycium PDF.js |
| Principles of Macroeconomics (earlier edition) | Full GET verified, 82,687,108 bytes | Individual PDF states CC BY 4.0 | Not tested in Lycium PDF.js |
| College Algebra (legacy direct URL) | Full GET verified, 56,807,291 bytes | Current OpenStax reuse pages describe the library as CC BY-NC-SA; the older title PDF says CC BY. Keep on policy review until the exact edition/assets and current terms are reconciled. | Not tested in Lycium PDF.js |
| Calculus Vol. 1, Preparing for College Success, Introduction to Sociology 3e, Microeconomics 3e, Macroeconomics 3e, College Success Concise | `403` XML response on range and no-Range requests | Per-title license evidence varies; inaccessible endpoint is not an eligibility result | Not tested |
| Introduction to Sociology 2e | `403` XML response on range and no-Range requests | Not cleared | Not tested |

This establishes a provider CDN that can serve direct browser-readable full PDFs without Lycium storage or bandwidth, but it does not yet establish 10–20 license-cleared, browser-rendered imports. Current OpenStax help/FAQ pages state a blanket CC BY-NC-SA policy, while several legacy individual PDF/title pages state CC BY 4.0. Exact edition and current provider policy must be reconciled before importing or presenting any title as license-cleared. Linking or embedding the provider-hosted file is also kept distinct from Lycium copying, adapting, or redistributing it.

## PDF.js range behavior and delivery policy

Lycium's `LibraryPdfViewer` currently supplies `rangeChunkSize`, `disableAutoFetch: true`, and `disableStream: true`, leaving `disableRange` at PDF.js's default (`false`). PDF.js does not blindly issue ranges: its capability check needs a readable `Content-Length`, `Accept-Ranges: bytes`, and compatible content encoding. If those headers are not exposed to browser JavaScript, it does not enable range loading and falls back to the ordinary full-file fetch. This makes a separate `disableRange` flag unnecessary just to recover from hidden range headers.

A per-source `disableRange: true` policy could still be useful for explicitly classified large `external_full` sources, but it is an optimization/resource policy, not a CORS workaround. It cannot make a source with missing `Access-Control-Allow-Origin` readable. Before adding a delivery-mode field to the publication schema, test the actual deployed viewer against a representative provider PDF and measure whether the existing automatic fallback works as expected. Browser retrieval and successful PDF.js rendering remain distinct statuses.

## Production import state

The existing Hefferon Linear Algebra and Siefken IBL Linear Algebra records were verified read-only in the authorized production Supabase project. Both publications and their current editions are published; each has one original-document asset reference, zero stored binary assets, and `storage_path` is null. Siefken's current PDF asset URL is pinned to the immutable GitHub commit. The Siefken page count is 284. No duplicate import was performed because both records already exist. This production check did not import any OTL/OpenStax candidate.
