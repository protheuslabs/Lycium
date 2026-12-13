# Assessment content production workflow

Assessment content is maintained as versioned JSON in `assessment-bank/v1`, grouped by framework and section. `apps/lycium-web/src/components/Assessments/examPrepBank.ts` is a test fixture adapter only; it is not the authoring surface. The public runtime loads a small manifest on the Assessment Library landing page and fetches a section chunk only when a learner opens that section.

## First complete learner release

Prioritize one complete nonadaptive Digital SAT and one Enhanced ACT core form: 54 SAT Reading and Writing questions, 44 SAT Math questions, 50 ACT English questions, 45 ACT Math questions, and 36 ACT Reading questions (229 total). Optional ACT Science and Writing are later additions. Do not wait for the longer-term 500 SAT / 750 ACT fixed-question inventory targets before shipping these first forms. A full-form count alone does not make a publishable release: each item and stimulus still needs an independent solution and separate editorial approval. Candidate math families may supply deterministic variation only after family review and generated-instance validation. Never copy official test content or imply that an approximate Lycium form reproduces proprietary adaptive routing or score conversion.

## Author a bounded batch

Create a batch JSON conforming to `lycium-assessment-question-batch-v1.schema.json`. Each question records its framework version, stable skill and concept IDs, author-estimated difficulty, estimated time, interaction, answer identity or grading rule, solution, provenance, review history, and publication state. Stimuli are revisioned separately and referenced by both ID and revision.

Example checks:

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:check -- ../../assessment-bank/candidates/sat-math-batch-001.json
corepack pnpm --filter @lycium/contracts assessment-bank:report
```

The checker validates JSON structure, question and stimulus references, duplicate revisions/prompts, option identity, answer membership, distinct choice text, and a rationale for every distractor. Structural validation does not prove semantic correctness. Numeric and expression answers must be independently solved; reading and reasoning answers must be checked against their stimulus. Record an `independent-solve` and a separate `editorial-approval` in the review history, with different reviewer identities, before publishing. New items need `review.status: approved` and `publicationStatus: draft` to enter the publish command.

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:publish ../../assessment-bank/candidates/sat-math-batch-001.json
```

Publishing preserves existing question and stimulus revisions, rejects a repeated revision instead of overwriting it, merges approved records into framework/section chunks, regenerates the inventory manifest, and copies the public chunks into the static site's asset directory. Public static items are not suitable for protected answer keys.

## Current migrated inventory

The initial JSON migration preserves the prior public sampler without upgrading its review claims: 24 published fixed questions, 25 retained revisions (one retired), 24 distinct families, two stimuli, eight stimulus-based questions, zero approved editorial questions, 18 legacy-unverified questions, six items still requiring editorial review, zero procedural families, and zero validated generated instances. The public manifest lives at `assessment-bank/v1/manifests/public-v1.json`. The report command also lists candidate batches and review counts separately from published inventory.

The candidate batch `assessment-bank/candidates/editorial-corrections-v1.json` contains six unpublished revision drafts for the live items awaiting editorial review. It adds item-specific distractor rationales, clarifies the ACT Science comparison, and corrects the ACT English concision answer so it retains the proposal as the subject of the discussion. The revisions pass structural validation but remain drafts; each still requires an independent solve and a separate editorial approval before it can replace a public revision.

The candidate batch `assessment-bank/candidates/sat-act-coverage-v1.json` adds 14 original draft questions across SAT Math, SAT Reading and Writing, ACT Math, ACT Reading, and ACT Science, supported by two original stimuli. These items remain unpublished and require an independent solve followed by separate editorial approval. Check its structure with:

```sh
corepack pnpm --filter @lycium/contracts assessment-bank:check -- ../../assessment-bank/candidates/sat-act-coverage-v1.json
```

## Content release rules

- Treat original, licensed, and authorized-adaptation rights as explicit per item and stimulus. Do not copy official or commercial questions into public content.
- Keep author difficulty distinct from empirical item statistics. Add empirical statistics only with sample size, method, and model/version metadata.
- Do not count procedural instances as fixed items. Report fixed revisions, families, approved content, generated instances, stimuli, review backlog, full-length forms, and fresh-form capacity separately.
- The public manifest records editorial-approved counts by section and estimates complete-form availability from approved items only. Legacy-unverified questions and drafts do not count toward a full SAT or ACT form. A student launch requires every section in the form to meet its blueprint count.
- A publication revision is immutable. Fixes produce a new revision and preserve the previous item for attempt reconstruction.
- A candidate batch may be structurally valid while remaining unresolved or unpublished. Standard publication requires approved content.

For an explicitly authorized early release, mark each unreviewed item `legacy-unverified` with no fabricated review history, keep its provenance note honest, and pass `--allow-unverified` to the publish command. This exception does not record editorial approval. Such questions may count toward a separately labeled early-preview form when the product owner also authorizes that preview, but never toward reviewed-form capacity. Use it only on the product owner's explicit direction.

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
