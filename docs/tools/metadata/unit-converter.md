---
tool: unit-converter
name: "Unit Converter"
classification: utility
subject: "Science"
route: /utilities/unit-converter
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Unit Converter

## Purpose and users

Convert common scientific and everyday measurements. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Calculator.net](https://www.calculator.net/) — Study a broad, free calculator directory; compare focused task entry, explanatory assumptions, results, and related-tool navigation. Do not copy its code or descriptive text.
- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether result provenance, data version, units, and uncertainty are visible for lookup-driven values; add the most useful missing context. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check authoritative data sources, units, versioning, and accessible presentation.
- **Correctness constraints:** State units and data provenance; identify uncertainty and value-version where relevant.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/quick-tools.spec.ts`
- `apps/lycium-web/src/components/Utilities/utilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Remember recent conversion pairs and allow users to quickly revisit frequently used conversions. Up to six category/from/to combinations persist in browser storage and can be restored with one action; verified on desktop/mobile after reload. Numeric input remains independent of the saved pair.
