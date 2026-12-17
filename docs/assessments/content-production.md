# Assessment content production workflow

Assessment content is maintained as versioned JSON in `assessment-bank/v1`, grouped by framework and section. `apps/lycium-web/src/components/Assessments/examPrepBank.ts` is a test fixture adapter only; it is not the authoring surface. The public runtime loads a small manifest on the Assessment Library landing page and fetches a section chunk only when a learner opens that section.

## First complete learner release

Prioritize one complete nonadaptive Digital SAT and one Enhanced ACT core form: 54 SAT Reading and Writing questions, 44 SAT Math questions, 50 ACT English questions, 45 ACT Math questions, and 36 ACT Reading questions (229 form slots). Optional ACT Science and Writing are later additions. Do not wait for the longer-term 500 SAT / 750 ACT fixed-question inventory targets before making the first forms available. Standard publication requires an independent solution and separate human editorial approval. An explicitly authorized preview may publish distinct independent-agent plus AI-editorial reviews, with legacy-unverified content separately disclosed; neither meets the human editorial approval bar. Candidate math families may supply deterministic variation only after family review and generated-instance validation. Never copy official test content or imply that an approximate Lycium form reproduces proprietary adaptive routing or score conversion.

## Author a bounded batch

Create a batch JSON conforming to `lycium-assessment-question-batch-v1.schema.json`. Each question records its framework version, stable skill and concept IDs, author-estimated difficulty, estimated time, interaction, answer identity or grading rule, solution, provenance, review history, and publication state. Stimuli are revisioned separately and referenced by both ID and revision.

Example checks:

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:check -- ../../assessment-bank/candidates/sat-math-batch-001.json
corepack pnpm --filter @lycium/contracts assessment-bank:report
```

The checker validates JSON structure, question and stimulus references, duplicate revisions/prompts, option identity, answer membership, distinct choice text, and a rationale for every distractor. Structural validation does not prove semantic correctness. Numeric and expression answers must be independently solved; reading and reasoning answers must be checked against their stimulus. Record each reviewer's type in the history: `automated`, `independent-agent`, `ai-editorial`, `human-editorial`, or `empirical-psychometric`. These labels describe different evidence and cannot be substituted for one another. `approved` requires an independent solve and separate human editorial approval. `independently-checked` records an independent agent solve plus a separate AI editorial review; it may be included in an owner-authorized preview with `--allow-agent-reviewed`, but does not count as human-approved content. New items need `review.status: approved` for standard publication.

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:publish ../../assessment-bank/candidates/sat-math-batch-001.json
```

Publishing preserves question and stimulus content, rejects a repeated revision instead of overwriting it, retires the preceding revision when a newer one is published, merges records into framework/section chunks, regenerates the inventory manifest, and copies the public chunks into the static site's asset directory. Public static items are not suitable for protected answer keys.

## Current migrated inventory

The current reconciled public bank contains 242 published fixed question revisions across 242 families. Of these, 170 have independent-agent solution review plus separate AI editorial review, 66 are legacy-unverified, six await editorial review, and zero have human editorial approval. It retains 245 revisions, including three retired revisions, and 53 distinct stimuli, with 113 active stimulus-linked questions. The report keeps these counts separate from 76 unpublished procedural-family candidates and zero validated generated instances. One nonadaptive SAT form and one Enhanced ACT core form meet their question-count blueprints; neither is human-editorial-approved. ACT Science remains a 7/40 optional section. The public manifest lives at `assessment-bank/v1/manifests/public-v1.json`.

Published first-release batches added 40 SAT Reading and Writing questions, 36 SAT Math questions, 26 ACT English questions, 39 ACT Math questions, and 29 ACT Reading questions. Current published section counts are SAT RW 60, SAT Math 44, ACT English 50, ACT Math 45, ACT Reading 36, and ACT Science 7. The blueprint requires 229 questions for one nonadaptive SAT and ACT core form; six extra SAT RW items bring the current bank total to 242. The interface distinguishes legacy-unverified questions from independently checked content. Forms are nonadaptive; ACT optional Science and Writing are unavailable; there are no official scaled scores, empirical calibration, or psychometric claims.

Acceptance evidence for this checkpoint: 15 focused Assessment form/inventory tests pass; the web TypeScript check passes; desktop Chromium Playwright flows pass for the SAT sampler, full SAT completion/recovery/report/targeted-practice journey, and full Enhanced ACT core section timing/report. The production build, mobile browser review, and deployment have not been completed.

The candidate batch `assessment-bank/candidates/editorial-corrections-v1.json` contains six unpublished revision drafts for the live items awaiting editorial review. It adds item-specific distractor rationales, clarifies the ACT Science comparison, and corrects the ACT English concision answer so it retains the proposal as the subject of the discussion. The revisions pass structural validation but remain drafts; each still requires an independent solve and a separate editorial approval before it can replace a public revision.

The candidate batch `assessment-bank/candidates/sat-act-coverage-v1.json` adds 14 original draft questions across SAT Math, SAT Reading and Writing, ACT Math, ACT Reading, and ACT Science, supported by two original stimuli. These items remain unpublished and require an independent solve followed by separate editorial approval. Check its structure with:

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:check -- ../../assessment-bank/candidates/sat-act-coverage-v1.json
```

## Content release rules

- Treat original, licensed, and authorized-adaptation rights as explicit per item and stimulus. Do not copy official or commercial questions into public content.
- Keep author difficulty distinct from empirical item statistics. Add empirical statistics only with sample size, method, and model/version metadata.
- Do not count procedural instances as fixed items. Report fixed revisions, families, approved content, generated instances, stimuli, review backlog, full-length forms, and fresh-form capacity separately.
- The public manifest records human-approved and independently checked counts separately. Preview-form availability includes published independent-agent-plus-AI-editorial and explicitly legacy-unverified items; the interface also displays those review counts. `reviewedFullLengthForms` counts only human-editorial-approved items. Drafts never count. A student launch requires every section in the form to meet its blueprint count.
- Published question and stimulus content is immutable. Fixes produce a new revision, retain the prior revision for attempt reconstruction, and mark it retired.
- A candidate batch may be structurally valid while remaining unresolved or unpublished. Standard publication requires approved content.

For an explicitly authorized preview, mark truly unreviewed items `legacy-unverified` with no fabricated review history, keep provenance honest, and pass `--allow-unverified`. For agent-reviewed content, record distinct independent-agent and AI-editorial events and use `--allow-agent-reviewed`; this does not claim human editorial approval. Preview-form capacity is tracked separately from human-approved form capacity. These preview exceptions were explicitly authorized for this development pass.

The candidate file `assessment-bank/candidates/act-writing-prompts-v1.json` contains 20 original ACT Writing prompt drafts with shared rubric guidance. They remain `draft` with `generated` review status and are not included in the public manifest or learner interface.

The three candidate files `assessment-bank/candidates/math-procedural-families-v1.json`, `math-procedural-families-v2.json`, and `math-procedural-families-v3.json` contain 76 SAT/ACT aligned numeric families adapted to Lycium's existing version 4 Practice Engine definitions and seeded conversion generator. The assessment test independently solves 1,000 deterministic seeds per family (76,000 total) and checks stable generation, rendered prompts, numeric grading keys, and framework metadata. These are candidate-generator checks, not published or independently editorial-approved families; the public manifest continues to count zero validated assessment instances. Run the focused test with:

```sh
corepack pnpm --filter @lycium/web exec vitest run src/components/Practice/assessmentProceduralFamilies.test.ts
```

The dedicated contract schema validates batch structure, while the focused test checks compilation and answer correctness. The inventory report lists the 76 candidate families and validation samples separately from published inventory. Validate each procedural-family batch against its dedicated schema and unique family-ID rule with:

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:check-procedural -- ../../assessment-bank/candidates/math-procedural-families-v1.json
corepack pnpm --filter @lycium/contracts assessment-bank:check-procedural -- ../../assessment-bank/candidates/math-procedural-families-v2.json
corepack pnpm --filter @lycium/contracts assessment-bank:check-procedural -- ../../assessment-bank/candidates/math-procedural-families-v3.json
```

The ACT writing candidate batch can be validated with:

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:check -- ../../assessment-bank/candidates/act-writing-prompts-v1.json
```

## Published procedural mathematics

The first release in `assessment-bank/v1/procedural/math-v1.json` contains 12
versioned families, six aligned to SAT and six to ACT, spanning 11 distinct
skill identifiers. Two families address percentages. The learner can launch
four newly generated numeric questions from the Assessment Library. Results
with matching skill identifiers also launch generated practice. Each saved
question includes its family revision, seed, parameter values, rendered prompt,
answer and explanation. Drafts and history are currently device-local.

The release uses the existing Practice Engine compiler and seeded generator.
The focused test checks 100 seeds per family against separate formula
implementations and verifies reproducibility, question uniqueness, grading and
snapshot serialization. This is 1,200 checked instances, not 1,200 authored
families. Review is AI editorial plus automated independent-formula checking.
No human editorial approval or empirical difficulty calibration is recorded.

Run the release and learner checks with

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:check-published-procedural
corepack pnpm --filter @lycium/web exec vitest run src/components/Assessments/proceduralPractice.test.ts
```

To publish a reviewed release envelope, use
`assessment-bank:publish-procedural -- <path> --allow-ai-reviewed` from the
contracts package. The command checks the existing family schema, review
evidence and advancing revisions, writes a new immutable release and updates
the learner index. Add independent formula checks for every new family,
run the tests, and refresh the public manifests with the assessment bank
publication workflow. Never edit a previously released family in place.

## Authoring generated tasks

The standalone assessment editor can add a published generated mathematics
question, select its family, inspect its solution and preview another seed.
The saved assessment stores the exact rendered question and its family revision,
seed and parameters. Import validates the snapshot against the immutable
published family revision. Learners enter numeric answers and receive
deterministic feedback after checking. This editor currently pins one instance
per task; it does not generate a new instance for each course attempt.

## ACT Science and Writing

The second Science release adds 36 original fixed questions across 12
stimuli. The bank now contains 43 Science questions and supports an optional
40-question, 40-minute section after the ACT core. A separate deterministic
scenario check derives or evaluates answers from the stimulus measurements and
experimental controls. Editorial review is AI-assisted. No independent-agent
or human editorial review is claimed for this batch.

The publication command permits this specific evidence type with
`--allow-automated-reviewed`. It requires a separate automated solution
check and editorial review record. Run
`assessmentScienceReview.test.ts` as part of the contracts test suite when
changing the batch. The source batch remains available for provenance.

The separate ACT Writing release contains 20 original, AI-editorial-reviewed
prompts. Learners can start a 40-minute essay, return to a saved draft and
review the rubric after submission or expiration. Drafts are device-local.
Writing is unscored and does not contribute to objective raw accuracy.

## Multipart assessment tasks

The assessment editor supports weighted numeric and single-choice parts,
conditional follow-ups, and explicit carried-forward credit for a numeric
operation on an earlier response. Each visible part contributes its own
maximum points. Method credit replaces the part's accuracy credit when the
reference answer is wrong and the configured operation is correct. Skipped
branches contribute no points. Supported operations are addition, subtraction,
multiplication and division by a constant. Unsupported symbolic methods
require another grading strategy.
