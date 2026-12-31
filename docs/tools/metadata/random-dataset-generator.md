---
tool: random-dataset-generator
name: "Random Dataset Generator"
classification: utility
subject: "Data & Analysis"
route: /utilities/random-dataset-generator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Random Dataset Generator

## Purpose and users

Generate reproducible uniform, normal, or integer x,y sample data. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.

- [RANDOM.ORG Gaussian generator](https://www.random.org/gaussian-distributions/) — **competitive workflow; reviewed 2026-12-27.** Distribution-specific random data generation; clarify mean/variance and distinguish nondeterministic service from local seeded output.
- [NumPy Generator multivariate_normal](https://numpy.org/doc/stable/reference/random/generated/numpy.random.Generator.multivariate_normal.html?highlight=square) — **technical, reference only; reviewed 2026-12-27.** Mean/covariance-driven samples; validate feasible correlation and document how bounds affect empirical correlation.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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


## 2026-12-27 — Focused workflow repair

- Reference-only workflow/technical benchmark: [R random-number generator reference](https://www.stat.ethz.ch/R-manual/R-patched/library/base/help/set.seed.html). Reviewed published documentation/product instructions, not a hands-on comparison. Explicit seed and RNG method support reproducibility. Distribution settings describe the generator, not an arbitrary correlated transform.
- Implementation: Reject mathematically impossible tiny samples and degenerate seeds instead of silently returning unrelated points; disclose transformed y bounds and integer rounding/clipping impact on achieved r.
- Evidence: 36 targeted model tests across chemistry, data, hypothesis and logic suites passed locally; standalone desktop/mobile acceptance cases contributed in `dec27-education.spec.ts` for integrated verification. Test two-row non-extremal correlation rejected, ±1 accepted, ordinary reproducibility maintained.
- Quality dimensions: functionality, reliability, usability, accessibility/interoperability as applicable; no score or maturity promotion. Processing remains local; no external service, dependency or copied source. This bounded repair uses existing primitives, not a major new capability.
- Next review: production browser verification, keyboard/screen reader behavior and narrow layout; benchmark broader representative workflows against references before making parity claims.


## 2026-12-31 workflow refinements

Existing Desmos and NumPy distribution workflow references support inspecting generated data visually. Show actual deterministic x,y samples in an accessible scatter plot without implying a fitted regression; label undefined empirical correlation explicitly when constant samples result. Browser case checks point count and centered singleton. Reuse existing shared scatter chart with optional fit; no new dependency. Remaining gap: distribution summaries and parameter controls. No maturity promotion or competitor parity claim.
