# Primitive Value assessment

The existing M0–M5 maturity, quality dimensions, competitive parity, demand, commercial potential, confidence and release decisions remain independent. Primitive Value is a strategic dimension linked from the existing tool quality profile using `primitiveValueRef`. It never changes publication eligibility. Unassessed tools have no P level.

## Scoring

Score each dimension from 0 to 5 and calculate the weighted sum divided by 5, rounded to the nearest integer. Use source and test evidence for realized scores. Potential scores describe a feasible future state and require a stated opportunity. They are projections.

| Dimension | Weight | Anchors from 0 to 5 |
| --- | ---: | --- |
| Computing relevance | 25 | none; local helper; narrow service; useful computing service; major subsystem; broadly foundational substrate |
| Cross-domain applicability | 20 | none; one feature; related tools; several categories; unrelated domains; broad independent adoption |
| Composition | 15 | none; implicit coupling; limited integration; defined interfaces; multiple working integrations; independently composable services |
| Engineering effort avoided | 15 | trivial; small helper; modest implementation; substantial workflow; complex subsystem; extensive proven system |
| Agent programmability | 10 | none; manual UI; partial inspection; structured operations; execution and validation; comprehensive permissioned control |
| Portability | 10 | inseparable; application-specific; significant adaptation; bounded adapter; readily reusable; independently portable |
| Strategic alignment | 5 | none; indirect; plausible; useful; directly relevant; essential to a documented future project |

Score implementation complexity by behavior and verification, never by line count or dependency size. Distinguish internal work, dependencies and integrations. The level bands are P0 0–14, P1 15–29, P2 30–49, P3 50–69, P4 70–89. Scores of 90–100 remain P4 until broad independent applicability is verified for P5. Projected P5 assumes that verification succeeds. Source review alone is low confidence. Local executable evidence can raise confidence after independent review; broad deployment and independent consumption are needed for high confidence.

## Evidence and scope

The assessment file records dimensions, capabilities, paths, contracts, runtime, dependencies, consumers, limits and opportunities. A capability may remain application-local. Lifecycle states are descriptive and need not advance sequentially. Planned work never earns realized credit. A dependency provides its own upstream functionality.

Run `node scripts/report-primitive-value.mjs --write` after changes and `--check` to validate the report and evidence paths. The inventory covers registered Studios and utilities. Library, Practice Engine and Assessments are separate product surfaces and require their own source review. The initial audit is preliminary and unreviewed entries remain unassessed.

The development catalog exposes the same assessment records for internal use. The public catalog and release thresholds do not use them.
