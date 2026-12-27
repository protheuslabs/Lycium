---
tool: random-picker
name: "Random Picker"
classification: utility
subject: "Study & Teaching"
route: /utilities/random-picker
priority: high
review_status: cataloged-implementation-review-pending
last_substantive_review: 2026-12-12
---

# Random Picker

## Purpose and users

Select one random entry from a supplied list of names, questions, or choices. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

High. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Wheel of Names FAQ](https://wheelofnames.com/faq/saving) (competitive benchmark): rounds can remove previous winners; keep a visible, ordered record of exclusions.
- [RANDOM.ORG List Randomizer](https://www.random.org/lists/) (workflow reference): every submitted entry is part of the list workflow, independent of visualization.

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [MiniWebtool Random Name Picker](https://miniwebtool.com/embedded/random-name-picker/) — **competitive; reviewed 2026-12-27.** List and wheel draws; make no-repeat behavior and participant count visible.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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

First-cycle competitive refinements (2026-12-09): added an animated SVG selection wheel (with reduced-motion support) and optional sampling without replacement (`Remaining: K / N` + `Reset pool`) backed by `parsePickerEntries` and `pickRandomIndexFromPool` in `AcademicAdvancedUtilityModel.ts`. Verification: TypeScript, 6 `AcademicAdvancedUtilityModel.test.ts` unit tests, and LOC guard pass (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add an animated selection wheel and optional sampling without replacement for classroom activities.

## 2026-12-12 improvement pass

Large lists use a truthful list-only draw instead of attributing an off-wheel result to a truncated wheel. Without-replacement draws now expose an ordered history until reset. Inputs and results remain transient and local. Next: keyboard and assistive-technology evaluation of the full draw sequence; parity unassessed.

Verification: standalone and Quick Tools on desktop Chromium/light and Pixel 7 Chromium/dark; TypeScript and static export passed. This is scoped workflow evidence, not an independent maturity evaluation.

## 2026-12-16 compact workflow follow-up

Added balanced random groups alongside the existing selection wheel. Fisher–Yates shuffling preserves duplicate entries; group generation does not consume the draw pool.

TypeScript and targeted tests checked. Picker grouping and checklist filtering were verified in the local browser; other browser interactions remain pending.
