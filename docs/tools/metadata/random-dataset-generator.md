---
tool: random-dataset-generator
name: "Random Dataset Generator"
classification: utility
subject: "Data & Analysis"
route: /utilities/random-dataset-generator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Random Dataset Generator

## Purpose and users

Generate reproducible uniform, normal, or integer x,y sample data. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check reproducibility, sample-size/assumption cues, and interpretation of outputs; improve one demonstrated gap. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check reproducibility, empty/small/degenerate datasets, and clear interpretation of output.
- **Correctness constraints:** State statistical assumptions, input size/shape limits, and handling of missing or degenerate data.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): extended `generateDataset` in `DataUtilityModel.ts` with an optional `targetCorrelation` parameter (`-1` to `1`) using the existing seeded PRNG and sample orthogonalization, and added the target-correlation toggle, input, and achieved sample `r` readout in `RandomDatasetUtility`. Verification: TypeScript, 6 `DataUtilityModel.test.ts` unit tests, and LOC guard pass (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add an optional target correlation between generated numerical variables, using the existing seeded generation model.
