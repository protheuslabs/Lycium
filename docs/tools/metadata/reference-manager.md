---
tool: reference-manager
name: "Reference Manager"
classification: utility
subject: "Study & Teaching"
route: /utilities/reference-manager
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Reference Manager

## External references

- [Zotero bibliography guide](https://www.zotero.org/support/creating_bibliographies) — Reference for saved bibliographic records, style selection, and formatted bibliography workflows; Lycium's first version remains local and intentionally smaller.

## Existing capability audit

- Citation Formatter already provides deterministic APA, MLA, and Chicago formatting through `formatCitation`.
- The existing formatter accepts authors, title, year, publisher, and URL, but does not save records, tags, or reading notes.
- No reference-management package is installed or needed for a browser-local first version.

## Product scope

Save, search, edit, and remove bibliographic records; attach tags and reading notes; render APA, MLA, or Chicago citations by calling the existing Citation Formatter model. Data remains in browser storage.

## Constraints

- Reuse `formatCitation`; do not create a parallel citation formatting implementation.
- Preserve Citation Formatter as the focused one-reference utility.
- Do not imply a complete Zotero/CSL database, DOI lookup, or cross-device synchronization.

## Acceptance evidence

- Deterministic model tests for normalization, create/update/delete, search, and reuse of existing styles.
- Browser verification of direct route, add/edit/search/delete, citation style, reload persistence, Quick Tools, responsive layout, and light/dark themes.

## Improvement history

Implemented and reviewed on 2026-12-07. Three manager model tests and six existing Citation Formatter tests pass; the manager uses the same `formatCitation` function for every displayed style. Playwright passed desktop/mobile for add, edit, search, delete, style selection, actual clipboard copy, reload persistence, Quick Tools, responsive layout, and light/dark themes. Screenshots were inspected at desktop and mobile widths. TypeScript and metadata parity pass (73 tools). The record store remains local to this browser and supports the existing formatter's limited fields, not full CSL metadata or DOI import.
