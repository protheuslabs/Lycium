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

First-cycle competitive refinements (2026-12-09): added `ParticleMeasurementChart.tsx` and bounded sample recording (`appendParticleHistorySample`) in `ParticleStudio.tsx` plotting live pressure (`pressure2D`), kinetic temperature (`kineticTemperature`), mean speed, total KE, and number density over simulation time with metric toggles plus pause/resume and reset controls. Verification: TypeScript, `particlePhysics.test.ts`, and LOC guard pass (live browser execution pending).

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a live measurement history chart for pressure, temperature and other supported simulation measurements, with pause and reset. Reference: PhET.
