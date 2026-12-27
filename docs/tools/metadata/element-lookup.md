---
tool: element-lookup
name: "Element Lookup"
classification: utility
subject: "Chemistry"
route: /utilities/element-lookup
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Element Lookup

## Purpose and users

Look up atomic numbers, weights, groups, and periods. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Ptable](https://ptable.com/about/) — Study responsive property layouts, trend visualization, deep links, keyboard/touch parity, and source-data caveats. Its interface and branding are copyrighted.
- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.

- [Royal Society of Chemistry periodic table](https://periodic-table.rsc.org/) (competitive/workflow, 2026-12-27): select an element to reveal structured properties including isotopes and ionization energy; improve direct lookup result grouping and data-context links.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether units, significant-figure behavior, and chemical-model assumptions are visible next to results; improve the least clear one if evidence supports it. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check formulas against independent reference cases, dimensional consistency, validation, and instructional clarity.
- **Correctness constraints:** State chemical model assumptions, units, significant figures, and applicable charge/stoichiometric constraints; do not imply a simplified model is experimental truth.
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

- [x] Add a compact element-property preview with electron configuration and a direct action to explore the selected element in Atom Studio. The handoff preserves the selected symbol in the URL and initializes a neutral Atom Studio workspace for that element; the existing Periodic Table link remains available. Verified with Oxygen on desktop/mobile.


## 2026-12-27 — Focused workflow repair

- Reference-only workflow/technical benchmark: [PubChem Element pages](https://pubchem.ncbi.nlm.nih.gov/docs/periodic-table-element-pages). Reviewed published documentation/product instructions, not a hands-on comparison. Direct case-insensitive name, symbol and atomic-number navigation; exact target should outrank substrings.
- Implementation: Exact symbols and names now appear first; Enter selects the first match; selected card identifies itself separately from search.
- Evidence: 36 targeted model tests across chemistry, data, hypothesis and logic suites passed locally; standalone desktop/mobile acceptance cases contributed in `dec27-education.spec.ts` for integrated verification. Check C selects Carbon even when Calcium/other matches exist; keyboard and touch workflows.
- Quality dimensions: functionality, reliability, usability, accessibility/interoperability as applicable; no score or maturity promotion. Processing remains local; no external service, dependency or copied source. This bounded repair uses existing primitives, not a major new capability.
- Next review: production browser verification, keyboard/screen reader behavior and narrow layout; benchmark broader representative workflows against references before making parity claims.
