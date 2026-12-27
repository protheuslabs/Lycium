---
tool: periodic-table
name: "Periodic Table"
classification: studio
subject: "Chemistry"
route: /tools/periodic-table
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Periodic Table

## Purpose and users

Explore elements, electron configurations, and periodic trends. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Ptable](https://ptable.com/about/) — Study responsive property layouts, trend visualization, deep links, keyboard/touch parity, and source-data caveats. Its interface and branding are copyrighted.
- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.

- [Royal Society of Chemistry table](https://periodic-table.rsc.org/) — **competitive; reviewed 2026-12-27.** Interactive historical and chemical element details; layer contextual facts without crowding the grid.
- [PubChem periodic table](https://pubchem.ncbi.nlm.nih.gov/ptable/) — **competitive; reviewed 2026-12-27.** Element-oriented structured data explorer; link property definitions and distinguish unknown values.
- [WebElements](https://www.webelements.com/) — **competitive; reviewed 2026-12-27.** Element-centered periodic reference; prioritize navigable individual element facts.
- [Wolfram|Alpha Chemical Elements](https://m.wolframalpha.com/examples/science-and-technology/chemistry/chemical-elements/index.html) — **workflow; reviewed 2026-12-27.** Queries by atomic number and element groups; use name/symbol/atomic-number search and canonical grouping.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## Verified baseline

- Registered as a studio with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check whether units, significant-figure behavior, and chemical-model assumptions are visible next to results; improve the least clear one if evidence supports it. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check formulas against independent reference cases, dimensional consistency, validation, and instructional clarity.
- **Correctness constraints:** State chemical model assumptions, units, significant figures, and applicable charge/stoichiometric constraints; do not imply a simplified model is experimental truth.
- **Architecture:** Reuse the current Studio route, document model, and shared tool workspace infrastructure; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/manual-course-editing.spec.ts`
- `apps/lycium-web/e2e/multimedia-lecture.spec.ts`
- `apps/lycium-web/e2e/native-embedding.spec.ts`
- `apps/lycium-web/e2e/periodic-table.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`
- `apps/lycium-web/e2e/slideshow-scientific-content.spec.ts`
- `apps/lycium-web/e2e/tools-landing.spec.ts`
- `apps/lycium-web/src/components/Atom/atomicModel.test.ts`
- `apps/lycium-web/src/components/Embedding/embedding.test.ts`
- `apps/lycium-web/src/components/Slideshow/scientificVisuals.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowApi.test.ts`
- `apps/lycium-web/src/courseData/persistentDemoCourse.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): upgraded the comparison view in `PeriodicTable.tsx` and `periodicTable.css` into a multi-element comparison drawer (`.periodic-compare-drawer`) supporting up to 5 elements with per-element remove/clear actions, a property-by-property comparison matrix across atomic radius, electronegativity, atomic weight, first ionization energy, electron affinity, density, melting/boiling points, standard state, and electron configuration with relative magnitude bars, plus a quick `Compare (N)` shortcut from the element inspector. Verification: TypeScript passes and `periodic-table.spec.ts` updated for multi-element comparison and removal (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a multi-element comparison drawer for atomic radius, electronegativity, mass, ionization energy and other available properties. Reference: Ptable.
