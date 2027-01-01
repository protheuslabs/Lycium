---
tool: scientific-calculator
name: "Scientific Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/scientific-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Scientific Calculator

## Purpose and users

Evaluate expressions, powers, roots, and trigonometric functions. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.
- [GeoGebra Graphing Calculator guide](https://help.geogebra.org/hc/en-us/articles/8379920754717-Graphing-Calculator) — Study coordinated algebra, graph, tools, and table views; preserve simple entry for first-time learners.
- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Desmos Scientific Calculator User Guide](https://help.desmos.com/hc/en-us/articles/47067799244941-Desmos-Scientific-Calculator-User-Guide) — competitive/interaction reference (first-party documentation, reviewed 2027-01-01); explicit DEG/RAD and previous Ans controls motivate unambiguous calculation state and history recall.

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

- `apps/lycium-web/e2e/quick-tools.spec.ts`
- `apps/lycium-web/e2e/tools-landing.spec.ts`
- `apps/lycium-web/src/components/Utilities/utilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added a collapsible calculation history (last 10 shown, capped at 50) above the keypad, with click-to-reload expressions and Clear history. Verified 7 × 8 = 78 then History (1) in Chromium with clickable entry.



Compact presentation pilot (2026-12-07): rendered the standalone calculator and Quick Tools popup at a narrow viewport. The shared calculator keypad was unnecessarily tall in the popup and pushed additional keys below the fold. Added a popup-scoped key-height and gap adjustment; the standalone layout remains unchanged. Rendered-theme/mobile follow-up is pending.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a collapsible calculation history with clickable expressions and reusable results.

## 2027-01-01 calculation-state reliability pass

- [Desmos Scientific Calculator User Guide](https://help.desmos.com/hc/en-us/articles/47067799244941-Desmos-Scientific-Calculator-User-Guide) — competitive and interaction reference; reviewed 2027-01-01 (first-party documentation only). Angle units and previous-answer reuse are explicit parts of the calculation workflow.
- Editing an expression, deleting/appending characters, or switching angle units previously left the previous result and copy action displayed as if they applied to the new input. The result is now invalidated while the previous successful Ans remains available; pressing Equals/Enter recalculates.
- Recall previously restored only the expression, not its angle units. History entries now identify their DEG/RAD context and restore the original mode together with the expression, clearing any unrelated result. No new persistence or engine dependency.
- Correctness and workflow dimensions; `jan1-math.spec.ts` exercises changed-input invalidation and DEG history restored from RAD on both configured viewport projects. Candidate browser/production verification pending; no score promotion. Next: assess clipboard error feedback and standalone keyboard navigation.
