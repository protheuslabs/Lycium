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
