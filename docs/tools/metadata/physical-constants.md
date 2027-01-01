---
tool: physical-constants
name: "Physical Constants Reference"
classification: utility
subject: "Science"
route: /utilities/physical-constants
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Physical Constants Reference

## Purpose and users

Search SI defining constants and selected conventional values. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.

- [SciPy constants](https://docs.scipy.org/doc/scipy/reference/constants.html) — **technical, reference only; reviewed 2026-12-27.** CODATA dataset and key lookup; present units, uncertainty and dataset edition.
- [Wolfram|Alpha Physical Constants](https://www.wolframalpha.com/examples/science-and-technology/physics/physical-constants/) — **workflow; reviewed 2026-12-27.** Named physical constant queries; make names and symbols searchable with exact unit labels.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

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

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added category browsing (universal, electromagnetic, statistical, mechanical), per-constant one-click copy in plain computational notation, and retained the existing search. Verified in Chromium on desktop width with 7 constants, 7 copy buttons, and a category selector.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add categorized browsing and one-click copying in standard or scientific notation, retaining source and unit information.


## 2027-01-01 scoped workflow correction

Search did not find ASCII symbols or scientific values that the app itself copied (g0, Na, 6.62607015e-34). Normalize Unicode and plain notation, rank exact symbols first, include copied values and show an explicit empty state. No constant dataset change. Existing reference coverage is sufficient: SciPy constants lookup and WolframAlpha public workflows; retained prior documentation-based evidence. No new dependency, copied implementation, source or data adoption. Quality dimensions: functional completeness and reliability, with interaction clarity where applicable. All three focused chemistry/engineering suites pass (46 model tests combined). Desktop/mobile standalone behavioral regression added in `jan1-chem-engineer.spec.ts`; combined browser and deployment verification pending. No score or maturity promotion. Next: Evaluate additional constants against the authoritative release before adoption.
