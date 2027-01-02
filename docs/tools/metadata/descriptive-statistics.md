---
tool: descriptive-statistics
name: "Descriptive Statistics Calculator"
classification: utility
subject: "Mathematics"
route: /utilities/descriptive-statistics
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Descriptive Statistics Calculator

## Purpose and users

Summarize numerical data with center, spread, modes, and quartiles. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Desmos Graphing Calculator guide](https://help.desmos.com/hc/en-us/articles/202529279-Desmos-Graphing-Calculator-User-Guide) — Study expression-first interaction, graph settings, keyboard access, and share/export affordances.
- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

## Open-Source Implementations

- **Reference only; local statistical model retained**, reviewed 2027-01-02: [simple-statistics](https://github.com/simple-statistics/simple-statistics) commit `bfd6fa3680b27dd83c0a1beb4fc17aa1298f421f` (manifest version 8.0.1), [sample variance implementation](https://github.com/simple-statistics/simple-statistics/blob/bfd6fa3680b27dd83c0a1beb4fc17aa1298f421f/src/sample_variance.js), [tests](https://github.com/simple-statistics/simple-statistics/blob/bfd6fa3680b27dd83c0a1beb4fc17aa1298f421f/test/sample_variance.test.js), [manifest](https://github.com/simple-statistics/simple-statistics/blob/bfd6fa3680b27dd83c0a1beb4fc17aa1298f421f/package.json), and [ISC license](https://github.com/simple-statistics/simple-statistics/blob/bfd6fa3680b27dd83c0a1beb4fc17aa1298f421f/LICENSE) inspected. Permits commercial use, copying and modification with copyright/permission notices. The testable local population statistic can be reused to compute sample variance with a distinct n − 1 denominator; package adoption is unnecessary, dependency terms/security/deployment not fully assessed. No source adopted.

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

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a box-and-whisker plot with labeled quartiles, median and outliers. Implemented from the existing median-of-halves statistics; outliers use the 1.5×IQR rule. Browser review verified desktop/mobile layout, the outlier case and an accessible description. TypeScript and metadata validation pass; standalone Playwright runner is blocked by sandbox process permissions.

## 2027-01-02 scoped workflow pass

- Previous output supplied only population variance/standard deviation; learners with a sample had to calculate the n − 1 correction elsewhere. Display both independently labeled statistics; mark sample dispersion undefined for one value, preserving the existing median-of-halves convention and population results.
- Existing graphing/calculator references remain sufficient for simple-tool floor. New technical documentation inspected at pinned simple-statistics source/tests above distinguishes sample and population calculations. No dependency or source adoption.
- Verification: `jan2-math.test.ts` shows expected results for [1,2,3] and singleton; 64/64 focused model cases passed overall. `jan2-math.spec.ts` covers corresponding UI; shared browser/production verification pending. Next: explicit quartile-method selection and larger inputs. No score/maturity promotion.
