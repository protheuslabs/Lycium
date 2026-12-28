---
tool: correlation-regression
name: "Correlation and Regression Calculator"
classification: utility
subject: "Data & Analysis"
route: /utilities/correlation-regression
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Correlation and Regression Calculator

## Purpose and users

Calculate Pearson correlation and a simple least-squares linear fit. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.
- [GeoGebra Graphing Calculator guide](https://help.geogebra.org/hc/en-us/articles/8379920754717-Graphing-Calculator) — Study coordinated algebra, graph, tools, and table views; preserve simple entry for first-time learners.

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

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display paired observations with a fitted least-squares line in an accessible responsive scatter plot; the existing result panel supplies the equation and R². Browser review verified desktop/mobile layout, responsive width, new points, fit line, equation and R². Plot is not interactive and regression assumptions remain untested.

### 2026-12-28 — Pearson numerical range
- Reproduced perfectly correlated pairs with magnitudes 1e100 and 1e-100 returning zero or Infinity despite R² = 1. Divide by each centered norm separately rather than multiplying variances; clamp floating-point roundoff to the mathematically valid interval. Reuses the existing graph regression implementation, no dependency needed.
- Existing Desmos and GeoGebra references support numeric/graph agreement. Scoped source read, revision-checked edit, and ZIP export completed through Runium's local MCP; full repository verification remains native.
- Added deterministic regression cases for both magnitudes and a standalone browser flow. No maturity promotion; remaining opportunity: more robust regression for spreads outside representable squared variance.
