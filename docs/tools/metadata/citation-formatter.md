---
tool: citation-formatter
name: "Citation Formatter"
classification: utility
subject: "Study & Teaching"
route: /utilities/citation-formatter
priority: high
review_status: reviewed
last_substantive_review: 2026-12-08
---

# Citation Formatter

## Purpose and users

Format APA, MLA, or Chicago author-date references from book, journal-article, and website metadata. Primary users are learners and educators who need a quick, reviewable citation without opening a full reference library.

## Development priority

High. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [ZoteroBib](https://zbib.org/) (competitive; first-party page reviewed 2026-12-27, not executed). Quick citation creation from URLs with editable bibliography and style selection; compare no-account formatting, manual corrections and copy/export options. Distinct focused product but shares Zotero ecosystem.
- [Overleaf bibliography](https://docs.overleaf.com/citing-and-references/creating-a-bibliography) (workflow; first-party page reviewed 2026-12-27, not executed). BibTeX bibliography workflow; consider transparent field validation and portable citation exports for academic writing.

- [Zotero bibliography guide](https://www.zotero.org/support/creating_bibliographies) — Study style selection, metadata capture, export formats, and the boundary between quick formatting and fully sourced reference management.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Source type controls the metadata fields and CSL item type. Authors, title, year, publisher/site, journal details, DOI, ISBN, and URL are available where relevant.
- Citation.js is loaded on demand; citations are formatted with its CSL engine. APA is supplied by Citation.js's CSL plugin; MLA 9 and Chicago 18 author-date use the official CSL style files bundled locally.
- Formatting is a local operation. The focused formatter does not save a personal reference library.

## Candidate first-pass improvement

The earlier single-source template could not distinguish book, periodical, and website rules and could not represent journal-volume/page details. The replacement form asks only for fields needed by each selected source type and formats those records through CSL.

## Review focus and constraints

- **Review focus:** Check all three source types, all available styles, first-use defaults, mobile use, and accessible form labels.
- **Correctness constraints:** Citation rules vary by edition and institution. Verify generated output against the selected guide before submitting academic work; this formatter supports APA, MLA 9, and Chicago 18 author-date.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/citationJsEngine.test.ts`
- `apps/lycium-web/src/components/Utilities/AcademicAdvancedUtilityModel.test.ts`
- `apps/lycium-web/e2e/citation-formatter.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08: Added source-type-aware formatting for books, journal articles, and websites with APA, MLA 9, and Chicago 18 author-date CSL output. The shared engine is Citation.js (MIT); the two repository-bundled third-party styles are from the CSL Styles project (CC BY-SA 3.0) and retain the project attribution. APA/MLA/Chicago and source-field mappings pass deterministic engine tests. The rendered route was manually exercised for all three source types at desktop width; typecheck and all 587 web unit tests passed. Citation correctness should still be checked against a user's assigned edition; this is not a full institutional style validator.

## Next review

Next: inspect the mobile route and confirm screen-reader behavior for loading/formatting updates. Consider additional CSL styles only when demand and license review justify the bundle cost.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add source-type selection for books, journal articles and websites, using the shared CSL engine as Reference Manager.

## Implementation references and licenses

- [Citation.js](https://github.com/citation-js/citation-js) — browser-capable, modular JavaScript citation parsing and formatting; MIT application code. Relevant modules: `@citation-js/core`, `@citation-js/plugin-csl`, `@citation-js/plugin-bibtex`, and `@citation-js/plugin-ris`.
- [CSL Styles](https://github.com/citation-style-language/styles) — bundled MLA 9 and Chicago 18 author-date styles are CC BY-SA 3.0. The utility surfaces attribution to learners.
- Integration difficulty: moderate; plugin setup and raw CSL loading are isolated in `citationJsEngine.ts` and dynamically imported so the citation engine is not needed until the utility formats a complete source.

## 2027-01-01 organizational author

- Existing Zotero bibliographic references establish the distinction between metadata fields and style-rendered output. The prior formatter interpreted every multi-word organization as a personal given/family name, causing initials in APA. Explicit `org:` author entries are now mapped to CSL literal names in the existing Citation.js pipeline, and blank organizations are rejected. A visible instruction describes the format; failed format attempts clear stale output.
- Shared CSL engine/model tests pass, including literal World Health Organization formatting; standalone browser regression covers formatting and empty input. No dependency or upstream code adopted; names remain user-entered. Next: assess anonymous and missing-date sources against relevant style guidance. No maturity promotion.

## 2027-01-01 production range integration repair

- Hosted browser verification exposed a pre-existing citeproc Chicago page-range crash hidden by stale APA output; the January organizational-author change correctly stopped returning stale output. The exact published bundle showed the minified nested `listify` sharing and overwriting its caller's loop cursor. The pinned citeproc 2.4.63 patch localizes the cursor and guards parsed ranges, preserving original style rules. No dependency version change or test weakening.
- Upstream source, license distinction, patch provenance and update/removal procedure: [patch notes](../../../patches/README.md). The installed dependency's source header and LICENSE offer CPAL 1.0+ / AGPL 3.0+; required existing notices are preserved. Browser assertions distinguish Chicago from stale APA and cover full and shortened page ranges, journal metadata, MLA website output and absence of formatting errors.
