---
tool: text-diff
name: "Text Diff Checker"
classification: utility
subject: "General"
route: /utilities/text-diff
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-12
---

# Text Diff Checker

## External references

- [JsDiff](https://github.com/kpdecker/jsdiff) documents bounded edit comparison and common-prefix handling (technical implementation).

- [Diffchecker text comparison](https://www.diffchecker.com/text-compare/) (competitive benchmark, 2026-12-12): aligns insertions and deletions and offers a changes-only view. The browser workflow should keep matching lines matched after inserted text.
- [Git diff options](https://git-scm.com/docs/diff-options.html) (technical reference, 2026-12-12): emits added and removed line counts and distinct change markers. No upstream code reused.

## 2026-12-12 improvement pass

Line alignment distinguishes real additions/deletions from unchanged text that shifted position. Named changes, separate original/modified line numbers, counts and a changes-only view convey results without relying on color. The bounded exact matcher reports oversized comparisons rather than freezing or guessing. All text stays in memory on this device; no network, storage, or export added. Next: independent accessibility and mobile review, word-level highlights, and large-document performance. Competitive maturity unassessed.

Verification: standalone and Quick Tools on desktop Chromium/light and Pixel 7 Chromium/dark; TypeScript and static export passed. This is scoped workflow evidence, not an independent maturity evaluation.

## 2026-12-15 scoped refinement

Added editor line counts, a line-numbered monospace result view with distinct markers, and a copyable diff report. `textDiffModel.test.ts` covers report formatting. Browser verification for this additional pass is pending.

## 2026-12-16 scoped refinement

- Added downloadable diff reports and text swapping.
- Grouped report actions to wrap on narrow panels.
- TypeScript and targeted ESLint checked. Browser interaction remains unverified.


## 2026-12-25 bounded development pass

- Reference review: 2026-12-25, official documentation/source; no hands-on competitor parity claim.
- Scope/evidence: A single edit in two 1,200-line mostly identical documents exceeded the DP cell cap. Remove unchanged prefixes and suffixes before bounded alignment, restore correct old/new line numbers. Retain original total characters/lines and changed-region cell cap.
- Privacy: existing browser-only processing and persistence policy unchanged. No catalog expansion, quality score or maturity promotion.
- Verification: production-mode build and TypeScript passed, 24/24 new Chromium desktop/Pixel 7 browser cases passed, including dark Quick Tools checklist workflow. Relevant deterministic model suites passed; UI captures reviewed for QR preview, checklist and edit forms. Production evidence pending.
- Quality dimensions addressed: functionality, reliability and usability; responsive behavior verified for the edited forms. Scores, maturity and official independent assessment remain unchanged.
- Next: check deployed desktop/mobile workflow and reassess independently; no claimed competitive parity.

## Open-Source Implementations

JsDiff reviewed [96bd4f2](https://github.com/kpdecker/jsdiff/tree/96bd4f241cb43408913d5000b2d591c499fccad9), [line diff source](https://github.com/kpdecker/jsdiff/blob/96bd4f241cb43408913d5000b2d591c499fccad9/src/diff/line.ts). [BSD-3-Clause license verified](https://github.com/kpdecker/jsdiff/blob/96bd4f241cb43408913d5000b2d591c499fccad9/LICENSE); reference only, no code copied, no added dependency; existing bounded model is enough for this gap.

## 2026-12-30 bounded workflow refinement

Existing pinned BSD-3-Clause JsDiff reference remains reference-only; existing model is adequate. The changes-only filter previously hid context visually but exported and copied the complete report; export and copy now explicitly follow the visible rows, and actions indicate changes-only mode. Full report remains available by clearing the filter. dec30-learning.spec.ts verifies the downloaded changed lines omit common text.

Existing documented references and internal implementations reviewed; no upstream source or dependency adopted. Candidate regression coverage added; integrated browser/production verification pending. No maturity or scores changed.
