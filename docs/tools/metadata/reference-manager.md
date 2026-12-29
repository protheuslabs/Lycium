---
tool: reference-manager
name: "Reference Manager"
classification: utility
subject: "Study & Teaching"
route: /utilities/reference-manager
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-29
---

# Reference Manager

## External references

- [Zotero bibliography guide](https://www.zotero.org/support/creating_bibliographies) — Reference for saved bibliographic records, style selection, and formatted bibliography workflows; Lycium's first version remains local and intentionally smaller.

- [Paperpile](https://paperpile.com/features/reference-manager/) — **competitive; reviewed 2026-12-27.** Multiple reference types and library organization; improve type-specific metadata fields and duplicate discovery.
- [Mendeley](https://www.mendeley.com/download-reference-manager/windows?prompted=true) — **competitive workflow; reviewed 2026-12-27.** Reference library organization and migration; keep user-controlled import/export and clear merge behavior.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Existing capability audit

- The tool previously stored local records and reused a limited hand-built `formatCitation` template, with no collection organization, external identifier lookup, or selected bibliography export.
- Citation.js was assessed and integrated for CSL formatting and BibTeX/RIS conversion. It is modular, browser-compatible, and MIT-licensed; the official bundled MLA 9 and Chicago 18 author-date styles are CC BY-SA 3.0 and are attributed in the UI.
- Crossref's public REST API supports DOI metadata lookup; Open Library's Books API supports ISBN lookup. No credential or paid service is required. A lookup sends only the identifier after the user activates the lookup control.

## Product scope

Save, search, edit, and remove bibliographic records; attach tags and reading notes; organize records in browser-local named collections; review DOI/ISBN metadata before saving; format selected bibliographies in APA, MLA, Chicago, BibTeX, or RIS. Data remains in this browser's local storage.

## Constraints

- Reuse the Citation.js/CSL engine shared with Citation Formatter; do not create a parallel citation implementation.
- Preserve Citation Formatter as the focused one-reference utility.
- Identifier metadata is a starting point, not authoritative truth; users review and edit every returned field before saving.
- Do not imply a complete Zotero library, full CSL metadata database, automatic discovery, or cross-device synchronization. ISBN lookup depends on Open Library coverage; DOI lookup depends on Crossref coverage and availability.

## Acceptance evidence

- Deterministic model tests for legacy migration, record validation, collection CRUD/assignment, identifier normalization, and lookup success/failure; engine tests cover real APA/MLA/Chicago and BibTeX/RIS output.
- Browser review of direct route, save/edit, collections, multi-select, RIS export, formatted citations, DOI metadata review, responsive layout, and reload persistence. Automated E2E cases cover collection assignment/export and formatter source types/styles.

## Improvement history

Implemented and reviewed on 2026-12-08. Three manager model tests plus the citation and lookup model/engine suites pass; the full web suite passes 587/587 and TypeScript passes. Live browser review verified saving a local record with notes/tags, creating a collection, selecting and filing the record, RIS export, a Crossref lookup for `10.1126/science.159.3810.56`, and an Open Library lookup for ISBN `9780140328721` (Roald Dahl's *Fantastic Mr. Fox*); returned fields were populated for review without saving. The selected record renders through the same Citation.js/CSL engine used by Citation Formatter. A desktop screenshot exposed the default 500 px workspace cap; the Reference Manager now uses an 84 rem two-pane workspace, which was visually rechecked at 1,162 px. Automated Playwright was attempted for desktop and mobile, but the configured server process exited with code 254 before tests started; it is not counted as passing. Mobile rendering for this batch remains to be reviewed. Records and collections remain in this browser; CSL support is intentionally narrower than Zotero, identifier coverage can vary, and imported fields require user review.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Reference collections — Add named research projects and collections, multi-select, and bulk collection assignment.
- [x] Automatic metadata lookup — Retrieve metadata by DOI and ISBN from Crossref/Open Library. Keep results editable and require an explicit user save.
- [x] Complete bibliography export — Format selected references with CSL and export APA, MLA, Chicago, BibTeX, or RIS.

## Implementation references and limits

- [Citation.js repository](https://github.com/citation-js/citation-js) and [documentation](https://citation.js.org/): MIT code; browser-ready modular engine. The UI loads the engine only when a citation is needed.
- [CSL styles](https://github.com/citation-style-language/styles): bundled official MLA 9 and Chicago 18 author-date style files use CC BY-SA 3.0; the tool includes attribution.
- [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/access-and-authentication/) and [Open Library Books API](https://openlibrary.org/dev/docs/api/books): public identifier lookups. No keys are configured or needed. The request body/query contains only the DOI or ISBN; returned metadata is not auto-saved.
- Integration difficulty: moderate; style plugin registration and two data-provider field mappings required tests and remain behind the existing local record model. There is no background synchronization, attached PDF storage, duplicate merging, or complete CSL coverage in this pass.

## 2026-12-26 workflow refinement

[Zotero Collections and Tags](https://www.zotero.org/support/collections_and_tags/) and [Adding Items](https://www.zotero.org/support/adding_items_to_zotero) (competitive workflows): operate on items shown in a selected collection or search, and retrieve identifier metadata for the intended item. Lycium clears hidden bulk selections when changing list scope and aborts stale lookup on identifier changes, entry changes, delete or save, preventing late results from overwriting a different draft. Save/collection validation occurs before updating React state.

Implementation decision: Existing Citation.js and lookup contracts retained. No upstream code copied; bug fixes are native scheduling/selection state.

Verification: scoped model/browser regressions added in dec26-productivity; hosted and production verification pending. Maturity unchanged.

## 2026-12-29 focused workflow refinement

Search now includes DOI, ISBN, source URL and journal/container title, enabling retrieval by identifier and publication. Existing Paperpile/Mendeley library references and bundled Citation.js are sufficient; no additional source reuse. Targeted test and browser scenario check retrieval; next assess duplicates and collection lifecycle. Verification claims limited to tests actually executed in release validation; no competitive parity or maturity promotion.
