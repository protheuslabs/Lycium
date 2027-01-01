---
tool: reading-time-estimator
name: "Reading and Speaking Time Estimator"
classification: utility
subject: "Study & Teaching"
route: /utilities/reading-time-estimator
priority: high
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-11
---

# Reading and Speaking Time Estimator

## Purpose and users

Estimate reading and narration time at configurable word-per-minute rates. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

High. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [WordCounter](https://wordcounter.net/) (competitive benchmark, 2026-12-11): accepts pasted text and provides timing with independent rate settings. Reuse Lycium’s existing text count model rather than requiring users to switch tools.
- [Words to Time](https://wordstotime.com/) (workflow benchmark, 2026-12-11): a focused words-to-duration calculator uses configurable speaking pace. Preserve direct word-count entry when no script is available.
- [The Read Time](https://thereadtime.com/) — competitive/workflow; reviewed 2026-12-27. Estimates reading and speech lengths for arbitrary text; compare clear silent-versus-aloud labels and display rate assumptions. First-party product description only.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Manual and pasted-text input modes share the same estimates. Pasted content is transient and not saved. Full parity, performance for large scripts and export have not been evaluated.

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

2026-12-09 — Reproduced that clearing the reading rate suppressed a valid speaking estimate and that a blank word count appeared as zero. Validate the two rates independently and require an explicit word count. Added unit and standalone browser regressions. Next: verify whether pasting a script directly would remove a useful handoff to the word counter.

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add adjustable reading-speed presets for careful study, normal reading and public speaking. Each preset updates the existing reading-rate control; the normal, careful and public-speaking values remain explicit estimates and can still be edited. Verified on desktop/mobile.

## Dec 11 workflow polish

- The Public speaking preset previously read and changed the reading rate. Reading and speaking presets now set and expose their own state. Users can paste a script without replacing their manual word count or storing the text. No quality score changed.

### Quality dimensions and limits

Functionality, accessibility, and interoperability. The text-to-count handoff uses memory only, without tool-level network calls or persistence. Long scripts, clipboard privacy on other platforms and independent accessibility evaluation remain unverified. No competitive parity assigned.

### Dec 27 numerical safety candidate

Live reproduction on main 997cea4d: a reading rate of 1e-320 displayed Infinity min NaN sec while speaking remained valid. Guard unsafe integer inputs and unrepresentable rounded second counts; isolate reading and speaking numeric range errors. No new dependency or rating change. Native Dot edited the scoped source in Runium and independently verified the exported patch: 16 model tests, production-mode Next build and TypeScript, 8 desktop/mobile browser workflows including Quick Tools, and recovery after invalid input passed. Full repository import, build, Git and deployment require external fallback; no new dependency. Production release verification remains pending.

## 2027-01-01 word-budget planning

- The existing Words to Time and WordCounter workflow references describe planning using words and speech duration. The estimator previously answered how long an existing draft takes but not how many words fit an available time. Add a time budget that independently calculates whole reading and speaking words from the current rates, without changing script/manual word counts.
- Model tests pass including fractional minutes, invalid rates and overflow; standalone browser regression covers both capacities and a temporarily invalid reading rate. Estimates exclude pauses and other speaking overhead. No new dependency. Next: assess pace ranges, no maturity promotion.
