---
tool: kinematics-calculator
name: "Kinematics Calculator"
classification: utility
subject: "Engineering"
route: /utilities/kinematics-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Kinematics Calculator

## Purpose and users

Solve constant-acceleration velocity and displacement equations. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.
- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Omni Velocity Calculator](https://www.omnicalculator.com/physics/velocity) — competitive; Supports velocity change under acceleration; clarify initial vs final velocity, units and constant-acceleration assumption.

- [Symbolab Acceleration Calculator](https://www.symbolab.com/solver/acceleration-calculator) — competitive; dedicated mechanics calculator entry point. Benchmark discoverable acceleration calculation, variable labels and unit defaults; actual calculation execution not reviewed.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## Open-Source Implementations

- **Reference only; local constant-acceleration model retained**, reviewed 2027-01-02: [SymPy](https://github.com/sympy/sympy), commit `59a0426eac5f03860db0bdd5ca8f6cfc265a1269`; inspect [algebra solvers](https://github.com/sympy/sympy/blob/59a0426eac5f03860db0bdd5ca8f6cfc265a1269/sympy/solvers/solvers.py), [solver tests](https://github.com/sympy/sympy/blob/59a0426eac5f03860db0bdd5ca8f6cfc265a1269/sympy/solvers/tests/test_solvers.py), and [BSD-3-Clause license](https://github.com/sympy/sympy/blob/59a0426eac5f03860db0bdd5ca8f6cfc265a1269/LICENSE). These can inform independent algebra verification, not the UI transition or path-range handling itself. Commercial redistribution with required notices/disclaimer and non-endorsement permitted. Full Python symbolic runtime not needed; dependency licenses, security and browser deployment unverified. No adopted source.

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

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added `solveKinematicsProfile` in `EngineeringAdvancedUtilityModel.ts` and synchronized `UtilityLineChart` plots for position `x(t)` and velocity `v(t)` over the shared `[0, t]` interval in `KinematicsUtility`. Verification: TypeScript, 12 `EngineeringAdvancedUtilityModel.test.ts` unit tests, and LOC guard pass; Playwright assertions added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add synchronized position-versus-time and velocity-versus-time plots for constant-acceleration solutions.

## 2026-12-28 scoped correctness pass

Negative known elapsed time previously returned an apparent solution even though the model assumes nonnegative time. Also solve the earliest small positive time using the product of roots to avoid cancellation (u=1e12, a=1, s=1 previously incorrectly returned zero).

Existing references (Omni Velocity and Symbolab Acceleration) retained; Dec 27 reference adequacy review sufficient for this model-only defect correction. No new code/dependency adoption. All ten new regression cases failed before the changes; 49 focused model tests passed afterward. Standalone route browser cases added in `dec28-math.spec.ts`; browser execution and production verification are part of the combined batch. Quality dimensions: functional correctness and reliability; no maturity or score change. Next: verify normal and boundary inputs across desktop/mobile and reassess wider common workflows.

## 2027-01-02 scoped workflow pass

- Solve-for switching previously erased the newly hidden input and left the previously unknown value blank, forcing users to re-enter a result they had just obtained. Preserve the current solved profile as known values when switching variable/equation, then clear the newly selected unknown.
- A finite answer could coexist with nonfinite displacement, position samples or velocity samples (e.g. constant 1e200 m/s for 1e200 s). Detect unsupported companion range before showing the motion profile and avoid overflowing temporary time sample multiplication.
- Omni and Symbolab references support explicit unknown selection and units; their existing documented coverage was sufficient. Local model/plots retained, no dependency.
- Verification: `jan2-math.test.ts` model range regression and focused existing tests passed (64/64 overall); `jan2-math.spec.ts` covers switching and graph error, browser/production verification pending. Next: distinguish multiple valid elapsed times transparently. No rating promotion.
