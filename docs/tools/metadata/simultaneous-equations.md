---
tool: simultaneous-equations
name: "Simultaneous Equation Solver"
classification: utility
subject: "Mathematics"
route: /utilities/simultaneous-equations
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Simultaneous Equation Solver

## Purpose and users

Solve small systems of linear equations and identify dependent or inconsistent systems. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.
- [GeoGebra Graphing Calculator guide](https://help.geogebra.org/hc/en-us/articles/8379920754717-Graphing-Calculator) — Study coordinated algebra, graph, tools, and table views; preserve simple entry for first-time learners.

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
- `apps/lycium-web/src/components/Utilities/mathAnalysisUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): replaced the raw semicolon-delimited text entry in `SimultaneousEquationUtility` with an editable equation / augmented-matrix grid supporting 2–6 variables with labeled coefficient and constant inputs. Verification: TypeScript and 12 `mathAnalysisUtilityModel.test.ts` unit tests pass; Playwright assertion updated in `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Replace raw coefficient text entry with an editable equation or augmented-matrix grid.
