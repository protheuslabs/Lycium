---
tool: word-counter
name: "Word and Character Counter"
classification: utility
subject: "Study & Teaching"
route: /utilities/word-counter
priority: high
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Word and Character Counter

## Purpose and users

Count words, characters, sentences, and paragraphs in text. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

High. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [WordCounter.net](https://wordcounter.net/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Shows current word and character totals plus reading time and writing goals; benchmark live count and useful target feedback.
- [Microsoft Word](https://support.microsoft.com/en-us/word/training/show-word-count) — **workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Count display supports selected text and full document; benchmark explicitly scoped counts for user-selected input.
- [Google Docs](https://support.google.com/docs/answer/39003?co=GENIE.Platform%3DDesktop&hl=en-001) — **workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Word count reports words and characters, including characters without spaces; evaluate clearly named count variants and punctuation handling.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check first-use clarity, local persistence, and export/recovery; remove one friction point only if the current flow demonstrates it. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check anonymous first-use flow, clear defaults, persistence, mobile use, and accessible controls.
- **Correctness constraints:** Make scoring and timing assumptions explicit; grading scales and institutional policies vary.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-09 — Reproduced inconsistent character totals for supplementary Unicode characters (for example, an emoji counted as two with spaces and one without). Both totals now use the same Unicode code-point count; this is not grapheme-cluster segmentation. Added unit and standalone browser regressions. Next: evaluate whether a learner-facing grapheme-count option is useful.

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add keyword-frequency analysis with optional exclusion of a visible, bounded list of common words. Matching is case-normalized, apostrophes remain in tokens, and the top 12 terms sort by frequency then alphabetically. Verified on desktop/mobile.

### 2026-12-17: Match the keyword list to the word count

- [WordCounter](https://wordcounter.net/) (direct benchmark): live totals and ranked keywords support editing a draft in place. Lycium should not split one repeated word into different rows because a pasted draft uses typographic apostrophes.
- [WordCount.com Word Frequency](https://wordcount.com/word-frequency) (workflow reference): its live table shows counts next to terms and documents how hyphenated words and apostrophes are treated. Lycium now uses one set of word boundaries for both totals and ranked terms; accent encoding and apostrophe style normalize only when grouping.
- Implementation: reuse Lycium's existing Unicode tokenizer in `AcademicUtilityModel.ts`; no new dependency or copied source. Dictionary segmentation for unspaced scripts and phrase-frequency analysis remain out of scope. The tool still processes text locally without saving it.
- Regression fixture: mixed apostrophe styles, composed and decomposed accents, hyphenated terms and decimal values; the total and ranked rows must agree.
- Verified locally: 13 academic model tests, web TypeScript, and the full Word Counter route in Next development mode on desktop Chromium and Pixel 7. Not yet deployed.

## 2027-01-01 scoped counts and decimal punctuation

- Microsoft Word's documented selected-text count workflow motivates live scoped statistics: selecting part of the draft now updates totals and keyword frequency together with an explicit selection/full-text indicator. No selection is persisted. The previously reconstructed sentence heuristic also counted decimal points (e.g. 3.14) as sentence boundaries; it now treats digit-separated decimal points as nonterminal.
- Model tests pass; standalone browser regression covers two decimal-containing sentences, selected-text scope and restoration of full-text totals. Sentence boundaries remain estimates (abbreviations and specialized notation are not fully parsed). Next: evaluate abbreviation handling. No new dependency or maturity promotion.
