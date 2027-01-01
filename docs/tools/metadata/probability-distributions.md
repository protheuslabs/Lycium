---
tool: probability-distributions
name: "Probability Distribution Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/probability-distributions
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Probability Distribution Calculator

## Purpose and users

Explore common discrete and continuous probability distributions. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.
- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [StatsKingdom normal distribution](https://www.statskingdom.com/normal.html) — **competitive; reviewed 2026-12-27.** CDF, PDF and inverse normal calculations; present requested probability and tail convention separately.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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

First-cycle competitive refinements (2026-12-09): added `buildDistributionChart` in `mathAnalysisUtilityModel.ts` and `DistributionGraph` in `MathAnalysisUtilities.tsx` rendering continuous PDFs (normal, exponential, uniform) and discrete PMFs (binomial, Poisson) with shaded cumulative regions `P(X ≤ x)` / `P(X ≤ k)` and highlighted point values. Verification: TypeScript, 13 `mathAnalysisUtilityModel.test.ts` unit tests, and LOC guard pass; Playwright assertions added to `chemistry-utilities.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Display the probability distribution graph and shade the requested probability region.


## 2026-12-22 performance pass (pending release)

- [SciPy binomial documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binom.html) and [Poisson documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.poisson.html), technical/workflow references reviewed 2026-12-22. Both distinguish point mass and cumulative probability. Their stable calculation methods motivate avoiding repeated factorial evaluation; native Python/C++ stack is not adopted or copied.
- Existing CDF and plot loops recalculated log-factorials/combinations from scratch at every point, O(n²) for extensive ranges. One-pass log-space recurrence preserves the existing probability formula and avoids underflow at the initial mass. Unit tests compare symmetric large binomial and representative graph points with independently evaluated point masses, including boundary probabilities. Standalone desktop/mobile and dark Quick Tools passed; production deployment pending. Dense plots on extreme tails remain a possible UI/performance improvement. No rating promotion.

Local Node 24 same-machine comparison (one run; not a browser benchmark): calculate + generate plot data at n=10,000, p=.5, k=10,000 took 1,859 ms on exact main vs 11 ms candidate; Poisson λ=700, k=10,000 took 2,238 ms vs 15 ms. Point counts identical (5,201 and 9,409). Actual rendering still needs measurement.

### Open-Source Implementations

[SciPy v1.16.2](https://github.com/scipy/scipy/tree/v1.16.2), [repository license](https://github.com/scipy/scipy/blob/v1.16.2/LICENSE.txt) (BSD-3-Clause; preserve notices/conditions on redistribution), [discrete distribution module](https://github.com/scipy/scipy/blob/v1.16.2/scipy/stats/_discrete_distns.py) is a reference-only candidate. Its Python/native dependencies and Boost-backed binomial calculations would require a significantly different browser integration; no code or dependency imported, and transitive redistribution terms not evaluated for adoption. Existing standalone TypeScript model is corrected without introducing runtime or licensing changes.

Dec22 candidate verification: production-mode build/typecheck, 28 focused model tests (three suites), eight dedicated standalone desktop/mobile checks and two dark Quick Tools workflow checks passed. The new distribution test initially used a mismatched label locator; switched to the observed accessible combobox role without changing the output assertion. No production verification or rating promotion.

## 2027-01-01 comparison workflow

Existing StatsKingdom and SciPy references support examining distinct distribution families and their separate parameter sets. Before: switching the family discarded all previous families' input keys, forcing users comparing normal and binomial distributions to reenter their values and losing intermediate invalid input too. The local state now retains namespaced per-distribution fields for the mounted session; changing families renders that family's remembered values or defaults. No remote processing or new storage/dependencies.

Workflow and reliability dimensions: `jan1-math.spec.ts` changes normal parameters, computes a different binomial example, then returns to both and checks exact retained results. Candidate browser/production verification pending; no maturity claim. Next: evaluate chart density for extreme discrete tails as previously noted.
