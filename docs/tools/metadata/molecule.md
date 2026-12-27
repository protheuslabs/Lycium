---
tool: molecule
name: "Molecule Studio"
classification: studio
subject: "Chemistry"
route: /tools/molecule
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: not-recorded
---

# Molecule Studio

## Purpose and users

Construct Lewis structures and explore molecular properties. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [MolView features](https://molview.com/features/) — Study molecule sketcher/viewer workflow, search, and model-to-data transitions; verify chemistry semantics against authoritative data.
- [Avogadro molecule editor docs](https://avogadro.cc/docs/getting-started/drawing-molecules.html) — Study molecular construction operations and document editing; distinguish visualization from validated computational chemistry.
- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Ketcher](https://github.com/epam/ketcher/) — competitive / technical / reference only; Documents atom/bond/template editing, SVG rendering and stereochemistry; prioritize explicit geometry manipulation and robust structure roundtrip tests. No code adoption or license review in this pass.
- [ChemDoodle](https://www.chemdoodle.com/) — competitive/visual; Documents 2D chemical drawing and separate 3D modeling; benchmark distinguishable representations, accessible editor tools and correct chemical artifacts.
- [RCSB PDB Mol* viewer](https://www.rcsb.org/3d-view/1CRN) — adjacent visual/workflow; Public molecular 3D view links annotations and coordinates; distinguish geometry viewing from certified structure calculations and expose provenance for imported data.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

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

- `apps/lycium-web/e2e/blackboard.spec.ts`
- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/learner-pages.spec.ts`
- `apps/lycium-web/e2e/lecture-timeline.spec.ts`
- `apps/lycium-web/e2e/library-original-artifact-live.spec.ts`
- `apps/lycium-web/e2e/molecule-studio.spec.ts`
- `apps/lycium-web/e2e/native-slide-transitions.spec.ts`
- `apps/lycium-web/e2e/periodic-table.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`
- `apps/lycium-web/e2e/slideshow-playback.spec.ts`
- `apps/lycium-web/e2e/slideshow-scientific-content.spec.ts`
- `apps/lycium-web/e2e/tool-workspace-header.spec.ts`
- `apps/lycium-web/e2e/tools-landing.spec.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardApi.test.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardModel.test.ts`
- `apps/lycium-web/src/components/Blackboard/instrumentSnapshots.test.ts`
- `apps/lycium-web/src/components/Embedding/embedProtocol.test.ts`
- `apps/lycium-web/src/components/Embedding/embedding.test.ts`
- `apps/lycium-web/src/components/Molecule/compoundLibrary.test.ts`
- `apps/lycium-web/src/components/Molecule/moleculeModel.test.ts`
- `apps/lycium-web/src/components/Molecule/moleculeTransition.test.ts`
- `apps/lycium-web/src/components/Sandbox/instrumentWorkspace.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowApi.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowModel.test.ts`
- `apps/lycium-web/src/components/Utilities/AcademicUtilityModel.test.ts`
- `apps/lycium-web/src/components/Utilities/utilityModel.test.ts`
- `apps/lycium-web/src/courseData/persistentDemoCourse.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

Responsive layout pilot (2026-12-07): rendered Molecule Studio at a narrow viewport. The command controls wrapped into several tall rows ahead of the workspace. Reduced control height, gaps, and padding within the existing container query; molecule model and controls are unchanged. Theme and wide-screen follow-up is pending.

First-cycle competitive refinements (2026-12-08): verified the contextual selected-atom and selected-bond editor introduced by commit `4d9c7753`; it exposes element, charge, lone-pair, bond-order, and delete controls beside the canvas. Added a render-only explicit-hydrogen toggle backed by `moleculeDocumentWithHydrogenVisibility`, which filters H atoms and attached bonds without mutating the authored document. Added an opt-in validation overlay using the existing `atomElectronStatus` contract: inconsistent atoms receive an exclamation ring and unsupported configurations receive a question ring. Verification: TypeScript passed; all 592 web unit tests passed, including stronger electron-status assertions and skeletal-hydrogen document preservation; tool metadata parity and `git diff --check` passed. A focused Playwright test covers toggles, formula preservation, contextual lone-pair editing, and overlay state. Automated Playwright could not start because the sandbox denied binding `127.0.0.1:5001` (EPERM); this is a runner limitation, not a passing browser test. Remaining limits: rendered desktop/mobile and light/dark inspection are still pending; simplified display can hide attached hydrogens but does not regenerate implicit hydrogen counts or claim that skeletal notation preserves formula derivation from the visible atoms alone.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Contextual atom editing — Selecting an atom or bond opens relevant editing controls without requiring repeated navigation through global toolbars.
- [x] Hydrogen visibility — Allow switching between explicit hydrogens and simplified skeletal representations while preserving the underlying molecular structure.
- [x] Molecular validation overlay — Visually identify problematic valence, incomplete structures or unsupported configurations directly on the affected atoms. Reuse existing chemistry validation.
