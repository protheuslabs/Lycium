---
tool: reaction
name: "Reaction Studio"
classification: studio
subject: "Chemistry"
route: /tools/reaction
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Reaction Studio

## Purpose and users

Balance equations and explore stoichiometry. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [PhET chemistry simulations](https://phet.colorado.edu/en/simulations/filter?subjects=chemistry&type=html) — Study concept-centered controls, model assumptions, inclusive features, and instructional prompts; use as a teaching reference, not a source of copied assets.

- [ChemCollective](https://chemcollective.org/activities/info/112) — **competitive workflow; reviewed 2026-12-27.** Randomized stoichiometric coefficient tasks with answer check; provide structured feedback linked to balancing.
- [WebQC Equation Balancer](https://www.webqc.org/balanced-equation-) — **competitive; reviewed 2026-12-27.** Chemical equation input and balanced results; expose supported formula syntax and atom balance.
- [ChemicalAid Reaction Stoichiometry](https://www.chemicalaid.com/tools/reactionstoichiometry.php?hl=en) — **competitive; reviewed 2026-12-27.** Reaction input and proportional quantities; retain explicit reaction species and unit basis.
- [ScienceGeek Balancing Equations](https://sciencegeek.net/Activities/RxnBalancing.html) — **workflow; reviewed 2026-12-27.** Practice with coefficient cells and separate answer reveal; keep editable coefficients and validation feedback.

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

- `apps/lycium-web/e2e/graphing-studio.spec.ts`
- `apps/lycium-web/e2e/learner-pages.spec.ts`
- `apps/lycium-web/e2e/lecture-timeline.spec.ts`
- `apps/lycium-web/e2e/multimedia-lecture.spec.ts`
- `apps/lycium-web/e2e/reaction-studio.spec.ts`
- `apps/lycium-web/e2e/slideshow-playback.spec.ts`
- `apps/lycium-web/e2e/tool-workspace-header.spec.ts`
- `apps/lycium-web/src/components/Blackboard/blackboardApi.test.ts`
- `apps/lycium-web/src/components/Embedding/embedProtocol.test.ts`
- `apps/lycium-web/src/components/Practice/problemAuthoring.test.ts`
- `apps/lycium-web/src/components/Reaction/reactionCapabilities.test.ts`
- `apps/lycium-web/src/components/Reaction/reactionModel.test.ts`
- `apps/lycium-web/src/components/Utilities/chemistryUtilityModel.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

- 2026-12-08 — Audited and verified the existing reaction equation editor (formula/phase/charge/coefficient inputs, add/replace controls, automatic balancing, and visible conservation table with net charge), curated atom-conservation mapping labels for the supported H2/O2/H2O case, and the reaction extent workflow in Particle View with initial particle quantities, batch output, limiting/exact-proportion results, and stoichiometric counts. Chromium route inspection confirms formula inputs (3), coefficients (3), atom-count rows (2), and 3 complete batches after setting stoichiometric quantities. These close the three open candidate items; mapped visualization beyond curated cases remains a next improvement.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Equation editing — Make reactant and product terms individually editable, with coefficient controls and visible balancing feedback. Verified 2026-12-08 in Chromium; existing model and controls audited.
- [x] Atom conservation visualization — Show consistent atom colors or labels across supported mapped reactions so students can follow conservation during playback. Verified curated H2/O2/H2O atom map and conservation table in Chromium.
- [x] Reaction extent control — Allow students to adjust the amount of reaction completed and observe remaining reactants, limiting reagent and products under the modeled assumptions. Verified initial quantities, batch output, and limiting/exact-proportion result in Chromium.
