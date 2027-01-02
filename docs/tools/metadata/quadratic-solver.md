---
tool: quadratic-solver
name: "Quadratic Equation Solver"
classification: utility
subject: "Mathematics"
route: /utilities/quadratic-solver
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Quadratic Equation Solver

## Purpose and users

Solve quadratic equations with real or complex roots. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.
- [GeoGebra Graphing Calculator guide](https://help.geogebra.org/hc/en-us/articles/8379920754717-Graphing-Calculator) — Study coordinated algebra, graph, tools, and table views; preserve simple entry for first-time learners.

## Open-Source Implementations

- **Reference only; local numeric solver and plot retained**, reviewed 2027-01-02: [SymPy](https://github.com/sympy/sympy), commit `59a0426eac5f03860db0bdd5ca8f6cfc265a1269`; [algebra solvers](https://github.com/sympy/sympy/blob/59a0426eac5f03860db0bdd5ca8f6cfc265a1269/sympy/solvers/solvers.py), [solver tests](https://github.com/sympy/sympy/blob/59a0426eac5f03860db0bdd5ca8f6cfc265a1269/sympy/solvers/tests/test_solvers.py), and [BSD-3-Clause license](https://github.com/sympy/sympy/blob/59a0426eac5f03860db0bdd5ca8f6cfc265a1269/LICENSE) inspected. Commercial use/modification permitted with redistribution notice/disclaimer and non-endorsement. Python symbolic runtime is outside the browser-local plotting gap; dependency/license/security and deployment fit unverified. Reuse Lycium's existing quadratic result and shared line chart rather than adopting external symbolic infrastructure.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

After inspecting actual input and result flows, test whether a compact domain/range explanation or worked example would prevent common misinterpretations. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check boundary cases, keyboard entry, readable notation, and whether an explanation helps validate results.
- **Correctness constraints:** Document domain restrictions, precision/rounding, and treatment of undefined or ill-conditioned inputs.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/src/components/Utilities/mathUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added a parabola preview using the existing UtilityLineChart, with vertex label and root-separation/complex-root guidance derived from the current coefficients. Verified in Chromium on the route with real roots; TypeScript passes.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a small parabola preview showing real roots and the vertex. Clearly distinguish complex roots.

## 2026-12-19 correctness pass

- [OpenStax, Quadratic Formula](https://openstax.org/books/elementary-algebra-2e/pages/10-3-solve-quadratic-equations-using-the-quadratic-formula) (mathematical reference): the discriminant classifies the roots and the formula divides by 2a. Use the solved coordinates for spacing instead of a second inconsistent formula.
- Before: deleting a silently solved a linear equation, and 2x² − 6x + 4 = 0 showed roots 1 and 2 but a spacing of about 1.414. Now: missing coefficients suppress the solution and graph, explicit a = 0 is still supported, and spacing matches the solved roots. Added standalone browser regression. No dependency or upstream source adopted. Next: align the vertex marker with its actual x-coordinate. Quality score unchanged.

## 2027-01-02 scoped workflow pass

- Before: the plot was centered around zero regardless of the vertex, so the marker was misleading for displaced parabolas and roots could be outside the plotted domain; no graph appeared for complex roots. Center the domain on the vertex, span real intercepts when applicable, label actual x bounds, and show complex-root parabolas so nonintersection is visual. Out-of-range previews are explicitly unavailable rather than invalid SVG.
- Desmos and GeoGebra graphing guides remain relevant and sufficient; OpenStax quadratic formula supplies the mathematical check. The existing graph primitive and solved-root values suffice; no external dependency or copied source.
- Verification: `jan2-math.test.ts` tests displaced real and complex cases; 64 focused model tests passed overall. Standalone browser regression in `jan2-math.spec.ts` checks roots, axis bounds and vertex, pending shared browser/production verification. Next: compare numeric range and graph-axis scaling. No maturity promotion.
