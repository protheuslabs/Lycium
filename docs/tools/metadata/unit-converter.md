---
tool: unit-converter
name: "Unit Converter"
classification: utility
subject: "Science"
route: /utilities/unit-converter
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-10
---

# Unit Converter

## Purpose and users

Convert common scientific and everyday measurements. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net Conversion Calculator](https://www.calculator.net/conversion-calculator.html) — **Competitive benchmark and workflow reference, reviewed 2026-12-10.** Presents the currently supported units as source and destination choices grouped by measurement type. Lycium can keep the convenience of saved choices while validating that both choices still belong to a live group.
- [NIST Guide to the SI, Appendix B.8](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8) — **Technical reference, reviewed 2026-12-10.** Lists conversion factors with explicitly named source and destination units. Use it to check unit identity and examples, not as a software benchmark; this repair leaves the existing factors unchanged.

- [Omni Conversion Calculator](https://www.omnicalculator.com/conversion/conversion-calculator) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Groups distinct conversion types within one converter; benchmark quick source/destination selection and explicit unit categories.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- The converter supports bidirectional quantity entry and browser-local recent pairs. Before this pass, stored strings naming removed units or units outside the selected category could make the recent-pair display fail.

## Candidate first-pass improvement

Check whether result provenance, data version, units, and uncertainty are visible for lookup-driven values; add the most useful missing context. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check authoritative data sources, units, versioning, and accessible presentation.
- **Correctness constraints:** State units and data provenance; identify uncertainty and value-version where relevant.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/quick-tools.spec.ts` and `apps/lycium-web/e2e/conversion-compatibility.spec.ts`
- `apps/lycium-web/src/components/Utilities/utilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

- **2026-12-24 — Show every unit and reject temperatures below absolute zero.** Converting a value now lists the equivalent in every unit for the selected measurement, and temperatures below absolute zero show an explicit error. Verified 1000 m conversion list and −500 °C rejection on desktop and mobile.
- **2026-12-10 — Recover recent conversions with obsolete storage.** Validate both saved unit IDs against the current category and drop unsupported records while retaining working pairs and the six-pair limit. Standalone and Quick Tools use the same parser; model tests cover mismatched and retired IDs. No units or formulas changed. Next review: audit displayed conversion assumptions for affine units.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Remember recent conversion pairs and allow users to quickly revisit frequently used conversions. Up to six category/from/to combinations persist in browser storage and can be restored with one action; verified on desktop/mobile after reload. Numeric input remains independent of the saved pair.
