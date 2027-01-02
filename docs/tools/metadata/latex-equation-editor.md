---
tool: latex-equation-editor
name: "LaTeX Equation Editor"
classification: utility
subject: "Mathematics"
route: /utilities/latex-equation-editor
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# LaTeX Equation Editor

## Purpose and users

Compose a mathematical expression with MathLive and copy its LaTeX source. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [MathLive](https://mathlive.io/mathfield/) — Study accessible math-field editing and keyboard input; preserve semantic LaTeX and verify output against the existing computation path.
- [GeoGebra Graphing Calculator guide](https://help.geogebra.org/hc/en-us/articles/8379920754717-Graphing-Calculator) — Study coordinated algebra, graph, tools, and table views; preserve simple entry for first-time learners.

- [CodeCogs fxEditor](https://fxeditor.codecogs.com/) — competitive/visual; Documents synchronized visual and LaTeX editing, keyboard navigation and MathML/image exports; preserve semantic markup, accessible math and explicit export formats.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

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

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added a categorized mathematical-template palette below the LaTeX source: Calculus (definite/indefinite integral, limit, derivative, partial), Matrices and vectors, Fractions and ratios, and Relations/arrows. Clicking a template appends its LaTeX into the editor. Verified in Chromium: 5 templates render under Calculus, dropdown switches categories, and clicking "Definite integral" appends `\int_{a}^{b} f(x)\,dx` to the source.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a categorized palette of commonly used mathematical templates, such as integrals, limits, matrices and fractions.

## 2027-01-02 source template placement

MathLive and CodeCogs references describe coordinated visual/source equation editing. The existing template palette appended every template to the end regardless of selected LaTeX source. Templates now replace the source selection or insert at the last source cursor; editing via the separate visual field resets that source context. Retains shared MathLive dependency and canonical LaTeX (no additional code, assets or packages). A browser scenario verifies preserved surrounding expression and returned source focus. Final live verification belongs to the release; no independent comparison or maturity promotion. Next: evaluate math-field-native insertion at its own cursor.
