---
tool: reynolds-number
name: "Reynolds Number Calculator"
classification: utility
subject: "Engineering"
route: /utilities/reynolds-number
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Reynolds Number Calculator

## Purpose and users

Estimate internal pipe flow Reynolds number and regime from fluid properties. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Omni Reynolds Number](https://www.omnicalculator.com/physics/reynolds-number) — **competitive; reviewed 2026-12-27.** Reynolds formula and example calculations; clearly explain dimensionless output and regimes.
- [Engineering ToolBox](https://apps.engineeringtoolbox.com/reynold-number-a_11.html) — **competitive; reviewed 2026-12-27.** Dynamic and kinematic viscosity modes; distinguish viscosity units and model inputs.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether a worked example and explicit unit/idealization labels make the solve-for path verifiable; improve one weak point. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check derivation, unit conversions, edge cases, and clearly bounded idealizations.
- **Correctness constraints:** State units, idealizations, valid operating range, and safety-relevant assumptions; distinguish educational estimates from design approval.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`
- `apps/lycium-web/src/components/Utilities/EngineeringAdvancedUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added a 3-zone flow-regime visualization in `ReynoldsNumberUtility` showing Laminar (`< 2,300`), Transitional (`2,300–4,000`), and Turbulent (`> 4,000`) pipe-flow regions, live marker pin, and circular-pipe assumptions. Verification: TypeScript, 12 `EngineeringAdvancedUtilityModel.test.ts` unit tests, and LOC guard pass; Playwright assertion added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a flow-regime visualization showing laminar, transitional and turbulent regions under the relevant pipe-flow assumptions.

## 2026-12-28 scoped correctness pass

Overflow from finite inputs was classified as turbulent. Reject the unrepresentable Reynolds number instead of rendering an infinite result and regime.

Existing references (Omni Reynolds Number and Engineering ToolBox) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.
