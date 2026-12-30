---
tool: personal-wiki
name: "Personal Wiki"
classification: utility
subject: "Study & Teaching"
route: /utilities/personal-wiki
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Personal Wiki

## Purpose and users

Create interlinked browser-local knowledge pages with `[[wikilink]]` navigation.

## 2026-12-15 scoped refinement

Page search now matches both titles and body text, and all pages can be exported as one Markdown document. Writes wait for saved-page hydration to avoid replacing an existing wiki with the initial template. Refined the sidebar/editor layout and mobile page navigation using theme tokens.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; whitespace check pending. No tests or rendered browser review were run.

## 2026-12-26 focused workflow refinement

- Competitive workflow: [Obsidian Backlinks](https://obsidian.md/help/plugins/backlinks) exposes linked mentions of the active note, and [Logseq linked references](https://blog.logseq.com/how-to-get-started-with-networked-thinking-and-logseq/) provides reverse navigation to source notes. Lycium now surfaces incoming wiki links and navigates to them. Distinct titles that normalize to the same ASCII slug no longer collide, while case-insensitive existing title navigation remains supported. No external graph engine, dependency or copied code.

Sources reviewed via first-party documentation; no direct competitor interface test or maturity promotion. Existing browser-local state pattern and native controls reused. Deterministic end-to-end coverage added in `e2e/dec26-planning-personal.spec.ts`; all five workflows plus populated-layout width checks passed in a minified component fixture on desktop Chromium and Pixel 7 (12 total checks). Screenshots inspected; minor control sizing/order refinements made and rerun passed. Full route, theme, embedding, CI, and live production verification remain pending integrated runner.

### Open-Source Implementations
- [Logseq repository](https://github.com/logseq/logseq/tree/637288608264a4dcbea33530b8094e57f721fcb7), exact reviewed HEAD; [AGPL-3.0 license](https://github.com/logseq/logseq/blob/637288608264a4dcbea33530b8094e57f721fcb7/LICENSE.md) confirmed via repository license API. Relevant source locations: `src/main/frontend/components/reference.cljs`, `src/test/frontend/db/reference_test.cljs`. ClojureScript graph/database architecture is disproportionate for a title-linked local list. Reference only; no dependency or code reuse, so upstream dependency licensing and redistribution obligations do not enter Lycium. Actual source-level algorithm not audited; no compatibility claim.

## External references

- [Obsidian Backlinks](https://obsidian.md/help/plugins/backlinks)
- [Logseq linked references](https://blog.logseq.com/how-to-get-started-with-networked-thinking-and-logseq/)
- [Logseq repository](https://github.com/logseq/logseq/tree/637288608264a4dcbea33530b8094e57f721fcb7)

- [Notion Wikis](https://www.notion.com/help/wikis-and-verified-pages) — **competitive; reviewed 2026-12-27.** Page-based wiki organization and verification; make page relationships easy to navigate while keeping local editing.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## 2026-12-30 bounded workflow refinement

Obsidian backlinks and Logseq linked references describe navigable linked notes. Duplicate and blank link tokens previously created redundant or inert controls; normalized case/whitespace and first-occurrence ordering now produce one meaningful link per title. Creating a page or following a wiki link clears the previous conflicting filter so the active note is visible in navigation. Native link parser and existing browser state reused; deterministic personalWikiLinks.test.ts and dec30-learning.spec.ts navigation coverage.

Existing documented references and internal implementations reviewed; no upstream source or dependency adopted. Candidate regression coverage added; integrated browser/production verification pending. No maturity or scores changed.
