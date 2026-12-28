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

### Flagship workflow benchmarks — 2026-12-28

First-party product documentation, scientific references and upstream source review only; no live interaction testing.

- [IUPAC Periodic Table of the Elements](https://iupac.org/what-we-do/periodic-table-of-elements/) — technical standard and visual reference for element name/symbol/number, official group and standard atomic weight representation. Use as a check on chemical semantics rather than copying the presentation.
- [CIAAW Standard Atomic Weights](https://ciaaw.org/atomic-weights.htm) — authoritative dataset reference for chemistry learners and professionals; interval values, measurement uncertainty, missing standard weights and documented revisions should not collapse into indistinguishable scalar values. Link provenance and date, with exact interval/tooltips where appropriate.
- [mendeleev](https://github.com/lmmentel/mendeleev/tree/b6c56166f019b0671c137d1794d804705b9bbfe8) — technical implementation; element/property lookup, isotope datasets, property metadata, export and property-colored visualizations. Benchmark the shape of structured data and unit/scope explicitness for the shared chemistry-core rather than moving the UI to Python.
- [Periodic-Table-JSON](https://github.com/Bowserinator/Periodic-Table-JSON/tree/a4859536499c2cb7ddf2666d8273e4ec98084d0a) — adjacent technical data/schema comparator; highlights phase-dependent density units, normalized density field and schema validation. Not authoritative chemistry data and not approved for reuse.

Existing Ptable is a direct interaction benchmark for toggling properties and trends, RSC for context and element narratives, PubChem for structured property drilldown, WebElements for comparing explicitly named electronegativity scales, and Wolfram|Alpha for query-based exploration. Keep a fast classroom picker separate from a full reference inspector; avoid duplicating element facts across tools.

## Source-reviewed workflow matrix and acceptance candidates

Reviewed Lycium commit `26d690e1`; no tests executed and quality profile remains unevaluated.

| Workflow | Lycium source evidence / limitation | Next acceptance check |
| --- | --- | --- |
| Locate and identify elements (essential) | `PeriodicTable.tsx` uses shared chemistry-core search by name/symbol/number, family legend, keyboard grid, multiple selection, picker and presentation modes. | Locate oxygen by name, O and 8; test unambiguous matching, keyboard arrow navigation including detached rows and disabled cells, focus restoration in picker, and touch layout on narrow viewport. |
| Inspect properties and uncertainty (essential) | Shared `chemistry-core/elements.ts` and `data/elements.json`; inspector shows eight properties, shell diagram, state and configuration. `formatProperty` displays null as unavailable; atomic weight uses display value. No visible source/version link in inspected component. | Compare Li/C interval, an element without conventional standard atomic weight and gas/solid densities against CIAAW and property-specific authoritative sources. Show units/conditions and explicit unavailability; never imply isotope mass number is a standard weight. |
| Trends and comparison (common) | Trend dropdown and color range use numeric values; compare drawer displays up to five and shows property bars, shell distributions and electron configuration. | Verify 2–5 element comparisons, selection/removal state, scale legend and missing values; distinguish numeric comparison from interval data; provide text value or accessible summary rather than color alone. |
| Integration & interoperability (common/advanced) | Component used as standalone multi-select and shared restricted picker. | Verify picker selection and return to Molecule/Atom workflows without modifying readonly state; if export is added, round-trip selected property values plus units, source/version and missing-data representation. |

Reuse existing chemistry-core tests and shared tile/widget; avoid separate datasets for Atom, Molecule and reaction tools. Chemistry-data updates need source provenance and independent regression fixtures rather than visual checks alone.

## Open-Source Implementations — 2026-12-28

- **mendeleev**, repository revision above. Root `LICENSE` read as MIT (copyright/permission notice required for substantial copies), `mendeleev/models.py` (element/property models), `mendeleev/vis/periodictable.py` (property visualization location identified from repository tree; file fetch timed out, contents not inspected), `tests/test_element.py` (element tests), `tests/test_isotope.py` (isotope tests). Reference-only, with possible build-time data verification/export architecture rather than adding a Python dependency to browser. Dataset and subdependency licenses, security, release compatibility and source validity not yet assessed; code license does not license all scientific data automatically. Validate sources/units and compare existing chemistry-core first; no copied data or code.
- **Periodic-Table-JSON**, revision above. Checked root `LICENSE.md` (CC BY-SA 3.0, explicitly attribution/share-alike), `README.md` (density phase/units), `PeriodicTableJSON.json` and `schemas/periodicTableJSON.schema` (data and schema; no test run identified). Reference-only; consider independently authored schema checks for existing data rather than copying the dataset. Any adaptation must satisfy attribution and share-alike for covered material and upstream data rights; dependency/asset/source license verification and data quality remain unresolved. No adoption.

For any later accepted source, pin a reviewed artifact, record data versus code licenses and provenance separately, document upstream update/revalidation cadence, and register shared chemistry-core capabilities for reuse.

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
