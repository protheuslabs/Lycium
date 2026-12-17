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
