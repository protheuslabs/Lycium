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

### Deeper flagship benchmark (2026-12-28)

- [PhET Balancing Chemical Equations](https://phet.colorado.edu/en/simulations/balancing-chemical-equations) and [Reactants, Products and Leftovers](https://phet.colorado.edu/en/simulations/reactants-products-and-leftovers) — **direct competitive/workflow refinement of PhET**, learners: picture-to-symbol matching, conservation feedback, predict and compare available molecules and leftover quantities. Keep balance feedback and quantity inputs as distinct learner tasks; not a source of copied artwork.
- [Wolfram|Alpha chemical reactions](https://www.wolframalpha.com/examples/science-and-technology/chemistry/chemical-reactions) — **direct competitive/workflow**, learners and general chemistry users: accepts equation and amount inputs, balances coefficients, presents ionic forms and predicts theoretical/percentage yield and limiting reactant. Benchmark input interpretation and clear answer units; do not imply equivalent product prediction or ionic equation derivation where Lycium does not implement it.
- [OpenStax Chemistry 2e — Reaction Yields](https://openstax.org/books/chemistry-2e/pages/4-4-reaction-yields) — **educational correctness**, introductory chemistry: find limiting reactant via moles/product equivalents, theoretical vs actual yield and dimensionally consistent percentage. Use worked examples to independently calculate acceptance fixtures, not as an interactive software competitor.
- [Cantera reaction/kinetics API](https://cantera.org/stable/python/kinetics.html) — **technical**, scientific simulation users: explicit species/reaction stoichiometric coefficient arrays, production rates and reaction-path diagrams. Distinguish stoichiometric bookkeeping from time-dependent kinetics; rate calculations and reaction feasibility are out of scope absent a validated mechanism and thermodynamic model.
- [ChemPy](https://github.com/bjodah/chempy/tree/v0.9.0) — **technical**, computational chemistry users: balance compositions and charge, distinguish impossible/underdetermined systems, generate exact coefficient fixtures. Prefer a small independently checked browser model to importing Python scientific infrastructure.
- [ChemTalk limiting reactants workflow](https://chemistrytalk.org/limiting-reactant-reagent/) — **educational workflow**, beginning chemistry learners: convert given units to moles, compare against coefficients, calculate product and remaining excess. Use the ordered reasoning as a candidate explainable result panel and label conditional conversions when some reactant amounts are unknown.

## Open-Source Implementations

- ChemPy, tag `v0.9.0` resolved commit `f6657dbd959cf225b238a2153b75576b5a7fc1c8`: reviewed [`balance_stoichiometry` in chemistry.py](https://github.com/bjodah/chempy/blob/f6657dbd959cf225b238a2153b75576b5a7fc1c8/chempy/chemistry.py), [test_chemistry.py](https://github.com/bjodah/chempy/blob/f6657dbd959cf225b238a2153b75576b5a7fc1c8/chempy/tests/test_chemistry.py), and actual [BSD-3-Clause license](https://github.com/bjodah/chempy/blob/f6657dbd959cf225b238a2153b75576b5a7fc1c8/LICENSE), requiring notices/disclaimer in source or binary-related materials and no endorsement without permission. Tests cover neutral/charged equations and underdetermination. Python/SymPy environment is not a direct fit for browser-local deterministic TypeScript; dependency licenses, present maintenance/security and WASM deployment compatibility are unverified. **Reference-only:** use independently derived test cases to compare exact positive coefficient solutions and explicit ambiguity errors against `reactionModel.ts`; no adoption, code copying or fork. Existing internal fraction/RREF and molecule parsing are a better starting point unless evidence demonstrates inadequacy.

## Prioritized workflow evidence backlog

Source inspected at main `26d690e`; current quality entry is unevaluated. Preserve the reaction model, atom/molecule visualization, embedded commands and shared workspace; reuse existing visualization primitives (`SVC-08`). These proposed checks do not constitute tested competitive parity.

1. **Essential correctness (WebQC/ChemPy/PhET):** `reactionModel.ts` uses exact fraction/RREF balancing and tests conservation including charge. Confirm (H_2+O_2 → H_2O) yields 2:1:2, an existing ionic fixture balances net charge, and impossible or underdetermined equations give reasoned feedback rather than an arbitrary coefficient set. Validate malformed formulas, duplicate species and charge/phase handling with `reactionModel.test.ts` and equation editor in `reaction-studio.spec.ts`.
2. **Essential quantity workflow (ChemicalAid/OpenStax/ChemTalk):** For hydrogen + oxygen with 3 mol H2 and 1 mol O2, verify 2 mol product and 1 mol H2 leftover; compare grams and mol results for the same sample and report actual vs theoretical percentage separately. If only one reactant amount is entered, confirm `stoichiometricOutcome` reports conversion mode and the omitted reactant assumption instead of claiming known limiting reagent. Test blank/zero distinction and nonfinite input, and verify visible unit labels in `ReactionStudio.tsx`.
3. **Common/competitive visualization (PhET/Cantera):** `createReactionPlaybackPlan` and `curatedWaterAtomPairs` currently provide a curated atom map, per existing history. Verify every displayed pair conserves identity through a replay; unsupported equations must explicitly fall back to count/conservation visualization instead of misleading atom mapping. Confirm repeated edits/reset cannot reuse stale playback plans. Use `ParticleView.tsx`, `ReactionEquation.tsx` and existing reaction capabilities tests; treat time as illustrative playback, not measured kinetics.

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

- 2026-12-31: **Correct Unicode ionic equation entry and preserved measured inputs.** Explicit superscript charges now parse separately from formula digits (e.g. sulfate SO4²⁻), preventing the previous malformed formula/incorrect charge. Manual coefficient edits and automatic balance preserve measured quantities; a species identity change clears only its own old inputs, and removing a species clears its obsolete particle count. This supports actual equation-to-quantity workflows benchmarked against WebQC and ChemicalAid, with a balanced barium sulfate fixture and route-level amount retention scenario. Model and route regressions in `reactionModel.test.ts` and `dec31-core.spec.ts`. Next: compare more ionic and hydrate inputs and clarify unsupported syntax; full predictive chemistry remains out of scope. ChemPy remains a reference-only exact-composition benchmark, no dependencies or source imported. No maturity promotion.
- 2026-12-08 — Audited and verified the existing reaction equation editor (formula/phase/charge/coefficient inputs, add/replace controls, automatic balancing, and visible conservation table with net charge), curated atom-conservation mapping labels for the supported H2/O2/H2O case, and the reaction extent workflow in Particle View with initial particle quantities, batch output, limiting/exact-proportion results, and stoichiometric counts. Chromium route inspection confirms formula inputs (3), coefficients (3), atom-count rows (2), and 3 complete batches after setting stoichiometric quantities. These close the three open candidate items; mapped visualization beyond curated cases remains a next improvement.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Equation editing — Make reactant and product terms individually editable, with coefficient controls and visible balancing feedback. Verified 2026-12-08 in Chromium; existing model and controls audited.
- [x] Atom conservation visualization — Show consistent atom colors or labels across supported mapped reactions so students can follow conservation during playback. Verified curated H2/O2/H2O atom map and conservation table in Chromium.
- [x] Reaction extent control — Allow students to adjust the amount of reaction completed and observe remaining reactants, limiting reagent and products under the modeled assumptions. Verified initial quantities, batch output, and limiting/exact-proportion result in Chromium.
