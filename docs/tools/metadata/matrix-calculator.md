---
tool: matrix-calculator
name: "Matrix Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/matrix-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Matrix Calculator

## Purpose and users

Add, multiply, transpose, and find determinants or inverses of small matrices. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [GeoGebra Graphing Calculator guide](https://help.geogebra.org/hc/en-us/articles/8379920754717-Graphing-Calculator) — Study coordinated algebra, graph, tools, and table views; preserve simple entry for first-time learners.

- [Desmos Matrix Calculator](https://help.desmos.com/hc/en-us/articles/4404851938445-Matrix-Calculator) — competitive/interaction; Documents editable matrix dimensions, supported transforms and mismatch warnings; make shape errors explicit before evaluating and preserve editable matrices.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

- [math.js inverse reference](https://mathjs.org/docs/reference/functions/inv.html) — technical/competitive reference (first-party documentation, reviewed 2027-01-01); explicit square-matrix inversion and result matrices motivate correct numerical behavior for invertible inputs. Documentation-only comparison; no code or dependency adopted.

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

First-cycle competitive refinements (2026-12-09): replaced raw comma/semicolon textareas in `MatrixCalculatorUtility` with spreadsheet-style `MatrixGridEditor` inputs supporting adjustable 1–6 row and column dimensions and a bracketed, aligned matrix output grid. Verification: TypeScript and 12 `mathAnalysisUtilityModel.test.ts` unit tests pass (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Introduce spreadsheet-style matrix cells with adjustable dimensions and formatted matrix output.

## 2027-01-01 scaled pivot stability

- [math.js determinant documentation](https://mathjs.org/docs/reference/functions/det.html) and [inverse documentation](https://mathjs.org/docs/reference/functions/inv.html) — technical/competitive references reviewed 2027-01-01, documentation only; return the determinant and inverse of square matrices. [SciPy inverse](https://docs.scipy.org/doc/scipy/reference/generated/scipy.linalg.inv.html) distinguishes singular and ill-conditioned matrices. No dependency or code adoption: math.js and SciPy are reference-only, and existing small-matrix TypeScript elimination remains browser-local.
- Before: using a single absolute tolerance derived from the largest whole-matrix coefficient incorrectly labeled diag(10^13,1) singular. Determinant and inverse now select pivots relative to each original row's magnitude (scales move with row swaps), retaining the existing small relative tolerance. This also preserves true singular detection. Model regression verifies the diagonal, a swapped-row matrix and a dependent matrix; browser regression verifies determinant and inverse on the standalone grid.
- Correctness dimension; `jan1-math.test.ts`, `jan1-math.spec.ts`; candidate browser/production verification pending and maturity unchanged. Next: review overflow and conditioning diagnostics for more extreme matrices.
