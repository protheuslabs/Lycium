---
tool: study-radio
name: "Study Radio"
classification: utility
subject: "Study & Teaching"
route: /utilities/study-radio
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Study Radio

## Purpose and users

Listen to continuous lo-fi radio while you study. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [DataMind FM embed docs](https://datamind.fm/embed/) — Use the documented embed and message API, verify exact origin and frame source, retain attribution, and check current browser/audio behavior.
- [Lofi Cafe embed](https://loficafe.net/embed/studying) — Compare supported embed controls, station behavior, attribution, and playback continuity; verify current terms before integration.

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

- `apps/lycium-web/e2e/tools-landing.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.
