---
tool: particle
name: "Particle Studio"
classification: studio
subject: "Chemistry"
route: /tools/particle
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Particle Studio

## Purpose and users

Explore gas motion, diffusion, temperature, and pressure. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [Falstad Gas](https://www.falstad.com/gas/gas.html) — **competitive; reviewed 2026-12-27.** Visual gas particle model; prioritize observable collision and thermal-motion relationships.
- [ExploreLearning Diffusion Gizmo](https://gizmos.explorelearning.com/find-gizmos/launch-gizmo?resourceId=417) — **workflow; reviewed 2026-12-27.** Diffusion simulation; distinguish particle trajectories and collective mixing with a guided reset.
- [NetLogo GasLab Free Gas](https://ccl.northwestern.edu/netlogo/models/GasLabFreeGas) — **technical, reference only; reviewed 2026-12-27.** Moving/colliding particles against walls or one another; state model assumptions and deterministic controls.
- [Molecular Workbench](https://mw.concord.org/modeler/molecular.html) — **technical, reference only; reviewed 2026-12-27.** Interaction-force-driven molecular dynamics; distinguish Lycium's intended idealized particle behavior from molecular-force models and validate trends.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

### Deeper flagship benchmark (2026-12-28)

- [PhET Gas Properties](https://phet.colorado.edu/en/simulations/gas-properties) — **direct competitive/workflow refinement of the existing PhET reference**, chemistry and physics learners: independently vary gas properties, compare wall collisions and pressure, explore temperature/mass versus speed and diffusion. Benchmark controlled experiments that preserve independent variables and communicate model limits.
- [Open Source Physics Singapore — Kinetic Theory of Gases](https://iwant2study.org/lookangejss/03thermalphysics_08kineticmodel/ejss_model_kinetictheoryofgases/index.html) — **competitive/visual**, learners: select individual particles to reveal motion trails, adjust conditions, reset experiment; candidate for a discoverable trajectory view that preserves aggregate readings.
- [LAMMPS pressure computation](https://docs.lammps.org/compute_pressure.html) — **technical**, molecular-dynamics researchers: pressure includes kinetic and interaction terms; dimension and degrees of freedom matter. Use as a model-labeling benchmark; no equivalence between Lycium's reduced, 2D hard-disc estimator and calibrated 3D pressure.
- [HOOMD-blue introduction](https://hoomd-blue.readthedocs.io/en/v6.1.0/tutorial/00-Introducing-HOOMD-blue/00-index.html) — **technical**, computational scientists: distinguish molecular dynamics integration from hard-particle Monte Carlo sampling. Study explicit state, reproducible seed and separation of integrator from observables, not full scientific package parity.
- [Matter.js](https://github.com/liabru/matter-js/tree/0.20.0) — **technical**, browser simulation developers: separate broad-phase/pair detection, collision resolution and rendering; evaluate architecture and performance against current bounded hard-disc solver, not a drop-in thermo model.

## Open-Source Implementations

- Matter.js, tag `0.20.0`, commit `8a67787735585f02c4b46eabf7b9fcc1c7c321da`: reviewed [collision detection](https://github.com/liabru/matter-js/blob/8a67787735585f02c4b46eabf7b9fcc1c7c321da/src/collision/Collision.js), [velocity resolution](https://github.com/liabru/matter-js/blob/8a67787735585f02c4b46eabf7b9fcc1c7c321da/src/collision/Resolver.js), [browser integration tests](https://github.com/liabru/matter-js/blob/8a67787735585f02c4b46eabf7b9fcc1c7c321da/test/Browser.spec.js), and actual [MIT license](https://github.com/liabru/matter-js/blob/8a67787735585f02c4b46eabf7b9fcc1c7c321da/LICENSE) (include copyright/permission notice on reuse). Browser JavaScript is compatible in principle; current security/maintenance, dependency licenses and determinism across browsers not assessed. **Reference-only**, not direct dependency, selective copying or fork. Contact impulses and broad-phase strategy merit a benchmark if pairwise scaling becomes a bottleneck; Matter.js rigid-body friction, angular degrees of freedom and default solver behavior are inappropriate substitutes without conservation and reproducibility evidence. No code adopted.

## Prioritized workflow evidence backlog

Source inspected at main `26d690e`; quality record remains unevaluated. Existing simulation has seeded initial conditions, bounded substeps, pairwise collisions, pressure samples and a measurement history chart. These are acceptance targets, not a verified failure list. Extend current model and `SVC-08` visualization seams rather than building a second simulation engine.

1. **Essential correctness (PhET/LAMMPS):** `particlePhysics.ts` states width is an immediate geometry edit, not a moving piston. Test wall pressure sampling under two container widths over a seeded observation interval, mass-dependent speeds at equal kinetic temperature, and conserved momentum/energy in isolated pair collision. Show pressure/temperature as reduced 2D quantities, not SI readings; avoid promising PV work. Extend `particlePhysics.test.ts` and verify labels in `particle-studio.spec.ts`.
2. **Common experiment (PhET/Open Source Physics):** In `ParticleStudio.tsx`, `ParticleViewport.tsx` and `ParticleMeasurementChart.tsx`, run two colored populations with divider in place, remove divider, and pause/replay a fixed seed. Compare population counts and mixing over time, prove pause freezes elapsed time/history, and reset restores declared initial state. Test accessible population/metric descriptions and whether individual trajectory tracing adds explanatory value without hiding aggregate metrics.
3. **Performance/reliability (Matter.js/HOOMD):** The existing pairwise loop in `advanceParticleSimulation` grows quadratically and caps substeps at 16. Benchmark representative maximum supported populations on desktop and phone, verify no nonfinite values or boundary crossings, and preserve repeatability across equal fixed-step trajectories. Consider spatial partitioning only if profiling demonstrates need; no import or new primitive until independent measurement.

Reference review evidence (2026-12-28): first-party documentation and pinned source/license files only; neither comparative hands-on testing nor new Lycium functional or production verification was performed. No maturity, score or lifecycle changes.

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
- `apps/lycium-web/e2e/learner-persistence.spec.ts`
- `apps/lycium-web/e2e/lecture-timeline.spec.ts`
- `apps/lycium-web/e2e/multimedia-lecture.spec.ts`
- `apps/lycium-web/e2e/native-slide-transitions.spec.ts`
- `apps/lycium-web/e2e/particle-studio.spec.ts`
- `apps/lycium-web/e2e/reaction-studio.spec.ts`
- `apps/lycium-web/src/components/Atom/atomicModel.test.ts`
- `apps/lycium-web/src/components/Blackboard/instrumentSnapshots.test.ts`
- `apps/lycium-web/src/components/Embedding/embedding.test.ts`
- `apps/lycium-web/src/components/Particle/particleLecture.test.ts`
- `apps/lycium-web/src/components/Particle/particlePhysics.test.ts`
- `apps/lycium-web/src/components/Reaction/reactionModel.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowModel.test.ts`
- `apps/lycium-web/src/components/Utilities/chemistryUtilityModel.test.ts`
- `apps/lycium-web/src/utils/courseGenerationJobs.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

- 2026-12-31: **Independent preset experiments and editable population identities.** Starting another instance of the same template previously reused its document ID; saving it could overwrite the first run. New preset instances receive distinct document IDs without changing seeded motion. Adding a replacement population after removing a middle population also previously attempted to reuse an occupied ID; select the next unused ID instead. Both changes support reproducible independent-variable experiments (PhET Gas Properties / Diffusion Gizmo). Model coverage verifies IDs, identical seeded particle trajectories and valid re-additions; route-level coverage in `dec31-core.spec.ts` exercises independent saved experiments and re-adding a population. Next: assess experiment-history export and explicit particle arrangements before expanding simulation scope. Matter.js remains reference-only; no dependency or upstream code adopted for document identity or population allocation. No rating changed.
First-cycle competitive refinements (2026-12-09): added `ParticleMeasurementChart.tsx` and bounded sample recording (`appendParticleHistorySample`) in `ParticleStudio.tsx` plotting live pressure (`pressure2D`), kinetic temperature (`kineticTemperature`), mean speed, total KE, and number density over simulation time with metric toggles plus pause/resume and reset controls. Verification: TypeScript, `particlePhysics.test.ts`, and LOC guard pass (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a live measurement history chart for pressure, temperature and other supported simulation measurements, with pause and reset. Reference: PhET.
