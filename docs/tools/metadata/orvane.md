---
tool: orvane
name: "Orvane"
classification: studio
subject: "Mathematics"
route: /tools/graph
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: not-recorded
---

# Orvane

## Purpose and users

Graph functions, datasets, and regression models. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.
- [GeoGebra Graphing Calculator guide](https://help.geogebra.org/hc/en-us/articles/8379920754717-Graphing-Calculator) — Study coordinated algebra, graph, tools, and table views; preserve simple entry for first-time learners.

- [MATLAB Curve Fitter](https://www.mathworks.com/help/curvefit/interactive-curve-and-surface-fitting.html) — **competitive workflow; reviewed 2026-12-27.** Interactive fit of measured data to models; present fitted equation and fit diagnostics together.
- [Plotly Studio](https://plotly.com/chart-studio-updates/?link=false&logo=false) — **workflow; reviewed 2026-12-27.** Data-source-driven graphs and image/HTML output; improve portable graph export and clear dataset state.
- [SciPy curve_fit](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.curve_fit.html?highlight=optimize+curve_fit) — **technical, reference only; reviewed 2026-12-27.** Separates independent variables and fit parameters; report model domains, nonconvergence, and errors rather than claiming fit success.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Verified baseline

- Registered as a studio with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

After inspecting actual input and result flows, test whether a compact domain/range explanation or worked example would prevent common misinterpretations. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check boundary cases, keyboard entry, readable notation, and whether an explanation helps validate results.
- **Correctness constraints:** Document domain restrictions, precision/rounding, and treatment of undefined or ill-conditioned inputs.
- **Architecture:** Reuse the current Studio route, document model, and shared tool workspace infrastructure; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/graphing-studio.spec.ts`
- `apps/lycium-web/e2e/learner-pages.spec.ts`
- `apps/lycium-web/e2e/tool-workspace-header.spec.ts`
- `apps/lycium-web/src/components/Tools/graphAgent.test.ts`
- `apps/lycium-web/src/components/Utilities/utilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09):
- Expression editor polish: extracted `OrvaneExpressionRow.tsx` with Desmos-style compact visibility toggle (`aria-pressed`), direct curve color selector, inline error status, and keyboard row navigation (`Alt+ArrowUp`/`Alt+ArrowDown`, `Cmd/Ctrl+Enter` to add a new expression row).
- Interactive analysis points: added `findExtrema` and `collectGraphKeyPoints` in `graphIntersections.ts` plus `GraphAnalysisOverlay.tsx` inside `GraphCanvas.tsx`, rendering clickable intersection, root, y-intercept, and local extremum markers directly on the graph with selectable coordinate labels.
- Parameter animation: extended `advanceAnimatedParameter` (`graphParameters.ts`) and `ParameterSliders.tsx` with `Bounce`, `Loop`, and `Once` looping modes alongside play/pause, `0.25×–4×` speed controls, reverse direction, and editable min/max/step bounds.
Verification: TypeScript, all 23 Orvane tests (`graphParameters`, `graphIntersections`, `graphAgent`, `graphCalculus`), and LOC guard pass (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Expression editor polish — Adopt Desmos-style expression rows with compact visibility controls, color selection, inline errors and keyboard navigation.
- [x] Interactive analysis points — Display calculated intersections, roots and extrema directly on the graph, with selectable coordinate labels. Reuse existing graph analysis.
- [x] Parameter animation — Extend existing parameter sliders with play/pause, adjustable speed, bounds and looping. Useful for demonstrating transformations in lectures.
