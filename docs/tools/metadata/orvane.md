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

### Deeper flagship benchmark (2026-12-28)

- [TI-Nspire CX II](https://education.ti.com/en/products/calculators/graphing-calculators/ti-nspire-cx-ii-cx-ii-cas/) — **competitive/workflow**, students and teachers: linked equation, graph and numerical table views; regression from entered lists. Use its synchronized representations as a target for editing parameters without losing the learner's place. Dedicated calculator/CAS hardware and its wider symbolic facilities are not required scope.
- [GraphSketch](https://www.graphsketch.com/) — **competitive/visual**, users needing a quick function or parametric graph: explicit axis ranges, tick spacing, grid, image sizing and direct download. Benchmark minimal input-to-artifact effort; no need to emulate its separate static settings page.
- [SymPy plotting](https://docs.sympy.org/latest/modules/plotting.html) — **technical**, Python math users: Cartesian/parametric curves, explicit domains and multiple plots; useful for independently checking sample coordinates and distinguishing symbolic math from numerical approximation. Python runtime is not a browser plotting replacement.
- [JSXGraph](https://github.com/jsxgraph/jsxgraph/tree/v1.10.1) — **technical/interaction**, web math and geometry authors: dynamic function graphs with slider-linked updates and bounded domains; evaluate as a plotting/hit-testing benchmark, not a new dependency by default.

## Open-Source Implementations

- JSXGraph, tag `v1.10.1`, commit `36e6b14fcbcad73f5adc6bfc02d22783bc37ade8`: reviewed [curve implementation](https://github.com/jsxgraph/jsxgraph/blob/36e6b14fcbcad73f5adc6bfc02d22783bc37ade8/src/base/curve.js), [slider-driven sine-curve example](https://github.com/jsxgraph/jsxgraph/blob/36e6b14fcbcad73f5adc6bfc02d22783bc37ade8/examples/curve.html) and [MIT license](https://github.com/jsxgraph/jsxgraph/blob/36e6b14fcbcad73f5adc6bfc02d22783bc37ade8/LICENSE.MIT); the header and README offer MIT or LGPL-3.0. Prefer MIT if future reuse is justified (retain copyright and license); third-party and dependency licenses, current maintenance/security, bundle cost and browser compatibility remain unverified. **Reference-only:** no fork, source copying or dependency integration. The browser-native JavaScript curve sampling/interaction is relevant, but first measure current `function-plot` behavior and preserve `graphDocument`, expression identity and agent/embedding contracts. Compare domain clipping with independent tests before any adapter prototype; no code adopted and no upstream sync commitment.

## Prioritized workflow evidence backlog

Source inspected at main `26d690e`; current quality record is unevaluated, and these are proposed acceptance checks, not confirmed gaps or promotions. Reuse the shared visualization/canvas catalog (`SVC-08`), existing graph models and workspace instead of inventing a second plotting system.

1. **Essential correctness (Desmos/SymPy/JSXGraph):** In `graphDomain.ts`, `graphIntersections.ts` and `graphCalculus.ts`, exercise a bounded parabola and a rational function with an excluded pole. Assert the graph and analysis markers respect domain limits, no false root/intersection at a discontinuity, and undefined table samples are distinguished from zero. Add model checks to the matching graph tests and browser coverage in `graphing-studio.spec.ts`.
2. **Common workflow (TI/Desmos):** In `GraphingStudio.tsx`, `GraphCanvas.tsx` and `graphDataset.ts`, import a small labeled CSV (including a blank row), confirm the plotted points and regression coefficients, then edit a datum and confirm fit/table/graph state is synchronized without a stale result. Check singular and nonpositive exponential inputs; show explicit diagnostic rather than silently fitting invalid data.
3. **Competitive polish (GraphSketch/GeoGebra):** Test desktop/phone graph framing, keyboard-operated expression controls and coordinate inspection. Configure bounds, create a graph artifact using the existing export workflow if present, and reload the saved document; verify identical expressions, viewport and labels. Report unavailable export separately before implementing it. Compare the number of steps and readable output with references.

Reference review evidence (2026-12-28): first-party documentation and pinned source/license files only; neither comparative hands-on testing nor new Lycium functional or production verification was performed. No maturity, score or lifecycle changes.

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
