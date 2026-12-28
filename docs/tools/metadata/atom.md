---
tool: atom
name: "Atom Studio"
classification: studio
subject: "Chemistry"
route: /tools/atom
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Atom Studio

## Purpose and users

Construct atoms, isotopes, ions, and orbital diagrams. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Ptable](https://ptable.com/about/) (workflow; first-party page reviewed 2026-12-27, not executed). Interactive periodic-table property and isotope information; connect atom/isotope selection to electron configuration and charge explanations.
- [Falstad hydrogen orbital viewer](https://falstad.com/qmatom/directions.html) (competitive/workflow; first-party page reviewed 2026-12-27, not executed). Hydrogen orbital visualization coordinates quantum-state controls and visual representations; show orbital model assumptions and views separately from simplified shell diagrams.
- [OpenSciEd Atom and Ion Builder](https://openscied.org/simulation/c-2-l5-atom-and-ion-builder/) (workflow; first-party page reviewed 2026-12-27, not executed). Build atoms and ions in an instructional simulation; compare charge feedback when changing proton and electron counts.
- [Hostos CUNY Atomic Structure Simulation](https://commons.hostos.cuny.edu/edtech/ai/atomic-structure-elements-simulation/) (workflow; first-party page reviewed 2026-12-27, not executed). Adjust proton, neutron, and electron counts with live mass-number feedback and downloadable PNG; benchmark independent student exercises and portable evidence, but the CC BY-NC material is reference only and not suitable for commercial reuse.

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.
- [NIST Fundamental Physical Constants](https://pml.nist.gov/cuu/Constants/index.html) — Use as an authoritative reference for constants, units, uncertainty, and adjustment/version dates; never silently present stale values as current.

### Flagship workflow benchmarks — 2026-12-28

First-party public documentation and source review, not hands-on comparison:

- [PhET Build an Atom](https://phet.colorado.edu/en/simulations/build-an-atom/about) — direct educational workflow for introducing element identity, charge and mass number; each particle operation should update physical and symbolic views together. Specific scenario within the existing PhET reference, not a second product.
- [PhET Isotopes and Atomic Mass](https://phet.colorado.edu/en/simulations/isotopes-and-atomic-mass) — educational interaction; distinguishes isotope identity from abundance-weighted atomic mass. If adopted as a lesson workflow, separate isotope mass number, measured isotope mass and population average, and use normalized abundance inputs. No implication these capabilities already exist.
- [PhET Models of the Hydrogen Atom](https://phet.colorado.edu/en/simulations/models-of-the-hydrogen-atom/about) — adjacent visual / educational reference: compare models and observations; explain assumptions when switching between shell and orbital views. Avoid depicting the simplified shell diagram as physically measured electron trajectories.
- [NIST Atomic Spectra Database](https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html) — technical data and scientific workflow; provides critically evaluated ground states and ionization energies for atoms/ions, with explicit charge selection. Use neutral and ionic ground-state cases for independently checking the current model, not a remote requirement for every edit.
- [mendeleev](https://github.com/lmmentel/mendeleev/tree/b6c56166f019b0671c137d1794d804705b9bbfe8) — open-source technical comparator; element, isotope, ion and electronic-configuration data models. Consider a build-time verification dataset and explicit unsupported cases rather than increasing the runtime simulation scope.

Existing Falstad is an orbital visual comparator, OpenSciEd and Hostos directly benchmark introductory particle/ion manipulation, Ptable provides element context, and NIST constants establish units and precision. Distinguish introductory learning from research-grade quantum modeling.

## Source-reviewed workflow matrix and acceptance candidates

Reviewed Lycium commit `26d690e1` source; quality record still unevaluated, no tests run.

| Workflow | Lycium source evidence / limitation | Next acceptance check |
| --- | --- | --- |
| Particle construction (essential) | `AtomicConstruction.tsx` exposes canvas and count controls, isotope selector; `atomicModel.ts` derives properties. | Build carbon-12, carbon-13 and C⁺; verify atomic number remains six, mass changes with neutron count, charge changes with electron count; check undo/redo and readonly/assessment cue suppression. |
| Electron configurations (essential) | `ElectronConfiguration.tsx`, `atomicValidation.ts` support occupancy and Pauli/Hund checks; `groundStateOrbitals` explicitly rejects unverified irregular elements, applies Cr/Cu exceptions and simplified ion filling. | Compare Cr, Cu, Fe²⁺ and an unsupported irregular element against NIST; unsupported ions must not be presented as verified configurations. Manual occupancy changes should report reasoned validation without confusing manual and generated values. |
| Model literacy and isotope provenance (common) | `atomicModel.ts` supports isotope presets and integer mass numbers, while current workflow has no abundance mixture editor in the source inspected. | Add explanatory labels/preset provenance only when authoritative data checked; distinguish integer mass number from atomic weight. A future mixture workflow must sum fractions to 100% and match an independently calculated weighted mean. |
| Access and resilience (common) | Shared viewport, document history and keyboard/touch controls are available in source. | Exercise count controls with keyboard, canvas on touch, configuration switching and JSON round-trip; preserve atom state when switching views and expose a readable summary without interpreting SVG. |

## Open-Source Implementations — 2026-12-28

- **mendeleev**, repository revision above. Root `LICENSE` actually read: MIT (commercial reuse permitted with copyright and permission notice). Checked `mendeleev/models.py` (element/isotope database classes), `mendeleev/econf.py` (typed subshell/electron configuration objects), `tests/test_ion.py` and `tests/test_isotope.py` (atom/ion and isotope lookup cases). Reference-only today; candidate build-time offline comparison and bounded fixture generation, not direct Python dependency in the browser or a fork. Database/source data rights and Python dependencies, security and pinned-release suitability not adjudicated; MIT for code is not a blanket license assurance for embedded data. Before selective code adaptation or generated data reuse, verify source rights, notice requirements and provenance for every adopted artifact. Keep existing TypeScript atomic model and shared chemistry-core interfaces; record upstream version/dataset date and review source changes if an integration is adopted.
- PhET applications above are workflow references only. Source and asset license/dependency chain not verified in this pass, and no code or assets adopted; do not conflate access to a public simulation with reuse rights.

Do not load a Python runtime or replace the current educational state model simply to use an upstream package; coordinate any verified reusable isotope/configuration data through chemistry-core and the shared primitive catalog.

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

- `apps/lycium-web/e2e/assessments.spec.ts`
- `apps/lycium-web/e2e/atom-studio.spec.ts`
- `apps/lycium-web/e2e/course-enrollment.spec.ts`
- `apps/lycium-web/e2e/learner-persistence.spec.ts`
- `apps/lycium-web/e2e/lecture-timeline.spec.ts`
- `apps/lycium-web/e2e/library-original-artifact-live.spec.ts`
- `apps/lycium-web/e2e/library-supabase-live.spec.ts`
- `apps/lycium-web/e2e/library-workspace.spec.ts`
- `apps/lycium-web/e2e/manual-course-editing.spec.ts`
- `apps/lycium-web/e2e/molecule-studio.spec.ts`
- `apps/lycium-web/e2e/multimedia-lecture.spec.ts`
- `apps/lycium-web/e2e/native-embedding.spec.ts`
- `apps/lycium-web/e2e/native-slide-transitions.spec.ts`
- `apps/lycium-web/e2e/periodic-table.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`
- `apps/lycium-web/e2e/reaction-studio.spec.ts`
- `apps/lycium-web/e2e/slideshow-editing.spec.ts`
- `apps/lycium-web/e2e/slideshow-playback.spec.ts`
- `apps/lycium-web/e2e/slideshow-scientific-content.spec.ts`
- `apps/lycium-web/e2e/tool-workspace-header.spec.ts`
- `apps/lycium-web/src/chemistry-core/chemistryCore.test.ts`
- `apps/lycium-web/src/components/Assessments/assessmentModel.test.ts`
- `apps/lycium-web/src/components/Atom/atomicModel.test.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardModel.test.ts`
- `apps/lycium-web/src/components/Blackboard/instrumentSnapshots.test.ts`
- `apps/lycium-web/src/components/CourseEditing/courseEditPrimitives.test.ts`
- `apps/lycium-web/src/components/Embedding/embedProtocol.test.ts`
- `apps/lycium-web/src/components/Embedding/embedding.test.ts`
- `apps/lycium-web/src/components/Flashcards/flashcardAgent.test.ts`
- `apps/lycium-web/src/components/Library/libraryRepository.test.ts`
- `apps/lycium-web/src/components/Library/supabaseLibraryRepository.test.ts`
- `apps/lycium-web/src/components/Molecule/compoundLibrary.test.ts`
- `apps/lycium-web/src/components/Molecule/moleculeModel.test.ts`
- `apps/lycium-web/src/components/Molecule/moleculeTransition.test.ts`
- `apps/lycium-web/src/components/Reaction/reactionModel.test.ts`
- `apps/lycium-web/src/components/Sandbox/instrumentWorkspace.test.ts`
- `apps/lycium-web/src/components/Sandbox/sandbox.test.ts`
- `apps/lycium-web/src/components/Slideshow/chemistryAverageMassLecture.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowApi.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowModel.test.ts`
- `apps/lycium-web/src/components/Utilities/AcademicUtilityModel.test.ts`
- `apps/lycium-web/src/components/Utilities/chemistryReferenceUtilityModel.test.ts`
- `apps/lycium-web/src/courseData/persistentDemoCourse.test.ts`
- `apps/lycium-web/src/courseData/supabaseCourseRepository.test.ts`
- `apps/lycium-web/src/runtime/supabaseEducationalArtifactRepository.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

First-cycle competitive refinements (2026-12-09): added `elementIsotopes` in `atomicModel.ts` and a compact nuclide/isotope selector (`aria-label="Select isotope"`) in `AtomicConstruction.tsx` that updates neutron count, mass number, isotope notation, and the nucleus visualization together while remaining hidden in readonly/assessment modes. Verification: TypeScript and 21 `atomicModel.test.ts` unit tests pass; Playwright assertion added to `atom-studio.spec.ts` (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a compact isotope selection control that updates neutron count, isotope notation and the existing atom visualization together.
