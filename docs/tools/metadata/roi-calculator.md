---
tool: roi-calculator
name: "Return on Investment Calculator"
classification: utility
subject: "Business & Finance"
route: /utilities/roi-calculator
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Return on Investment Calculator

## Purpose and users

Calculate simple investment gain and return as a percentage of initial cost. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.

- [Omni ROI](https://www.omnicalculator.com/finance/roi) — **competitive; reviewed 2026-12-27.** Investment cost, proceeds and annualized option; separate simple and duration-dependent returns.
- [Calculator.net ROI](https://www.calculator.net/roi-calculator.html) — **competitive; reviewed 2026-12-27.** Investment time and annualized comparative result; retain negative and zero outcomes and explicit assumptions.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether rate period, timing convention, and calculation assumptions are explicit; add a result breakdown only where it improves verification. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check formula cases, timing conventions, amortization/rounding, and explanatory output.
- **Correctness constraints:** State rate period, cash-flow timing, compounding and rounding assumptions; do not present estimates as personalized financial advice.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add annualized ROI (CAGR) when an investment duration is supplied, labeled with its single-initial-investment/single-terminal-value assumption alongside simple ROI. Model checks and browser review verify 25% total ROI and 7.72% annualized over three years; desktop/mobile layouts have no horizontal overflow.


## 2026-12-22 correctness pass (pending release)

- [Calculator.net ROI](https://www.calculator.net/roi-calculator.html) (direct competitive reference) separates net gain, basic ROI, and annualized ROI; [Omni ROI](https://www.omnicalculator.com/finance/roi) (workflow reference) separates basic from annualized ROI. Public interface text reviewed 2026-12-22; no source copied. Both show why total return does not require elapsed time.
- Clearing final value previously appeared as a total loss, and a missing duration suppressed a valid total ROI. Require explicit amounts, retain zero as a valid final value, make duration optional, and calculate CAGR only for a supplied duration; leave the existing model and scope (one initial and one final value) intact. Standalone desktop/mobile and dark Quick Tools regressions passed; production deployment pending. No quality score change.

Dec22 candidate verification: production-mode build/typecheck, 28 focused model tests (three suites), eight dedicated standalone desktop/mobile checks and two dark Quick Tools workflow checks passed. The new distribution test initially used a mismatched label locator; switched to the observed accessible combobox role without changing the output assertion. No production verification or rating promotion.


## 2027-01-02 scoped workflow refinement

Existing Calculator.net and Omni total/annual return references remain suitable. Negative return previously appeared as a negative “gain”; now the loss amount is explicitly labeled, retaining the signed ROI. CAGR uses log difference/expm1 rather than a potentially underflowing intermediate ratio (the deterministic regression uses 1e250 to 1e-80 over 100 years). Local calculation only; no dependency or proprietary-source adoption. Next: validate representative holding periods and avoid implying fees or interim cash-flow support.

Evidence: source-inspected against main; focused model suites 49/49 passed (where applicable), dedicated user-facing route regression in `e2e/jan2-business.spec.ts` prepared for integrated desktop/mobile verification. No maturity or score changes; production verification pending.
