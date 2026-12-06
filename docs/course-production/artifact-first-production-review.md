# Artifact-first course production review — 2026-12-05

## Outcome

The repository now enforces and demonstrates the artifact-first composition path for newly generated V1 course content. The review course is a supervised, two-module production sample in `ready_for_review`; it is not a complete semester course, a live-model generation run, or a public course publication.

> **Status update — 2026-12-06:** The independent-artifact authoring checkpoint in [`independent-artifact-authoring.md`](../independent-artifact-authoring.md) supersedes earlier hosted-infrastructure blockers. The discoverability migration was applied; referenced artifact revisions were restored and the published course v12 integrity assertion passed. Shared authoring routes completed bounded live-model generation of independent hosted presentation and assessment revision 1. The Utah CHEM 1210 2026–27 catalog-detail evidence is now present in the Academic Directory; no current syllabus or catalog-defined measurable outcomes are claimed. The new artifacts were not attached to a new authenticated course draft because an owner session was unavailable; the earlier published course's references remain intact. The rest of this review's two-module sample, human-review, and full-course limitations remain applicable.

> **Learner verification — 2026-12-06:** The deployed course v12 was opened in Chrome. Stoichiometry sections 2.1 (balanced equations and mole ratios), 2.2 (mass-to-mass calculations), 2.5 (self-study quiz), and 2.6 (module summary) rendered their pinned revision 1 artifacts. Sections 2.1 and 2.2 showed the presentation transcript/scripts and the deck's native Molecule Studio visual; the 10-question quiz displayed its self-study/non-proctored notice. Supabase confirms the course is published and the three stoichiometry artifacts are public but non-discoverable, each at published revision 1 with `supervised-agent-authored` provenance and `editorial-review-required` status. This verifies delivery, not independent chemistry approval.

The content review found one bounded editorial defect in slide 7's script: an abandoned self-correction (“Check the stoichiometry carefully”) precedes the correct final arithmetic. The math is correct, but the script should be revised into a clean explanation and published as a new artifact revision through the authenticated workflow. The authoring browser session was signed out, and the deployed Pages authoring API is not configured, so no hosted content was modified. The actual module remains awaiting human chemistry/editorial review.

## Existing pipeline reused

This work extends Lycium's existing curriculum and source-packet planning, staged section fill, Assessment V1 authoring, Slideshow document model, artifact persistence/publication path, course quality evaluator, reader, iframe host, and instrument document/renderers. No second generation engine or instrument renderer was introduced.

New V1 course validation requires one independent Slideshow reference for Learn sections and one independent Assessment V1 reference for Apply sections. Loose learner-facing section blocks are rejected for the new composition mode. Legacy course formats remain renderable. Objective, concept, competency, source, and curriculum mappings stay in wrapper metadata for planning, retrieval, and traceability.

The stage source-context selector examines all supplied source text and keeps only the strongest bounded excerpts for a model call. A regression test places the only relevant passage after the former 220-chunk cutoff. That selector itself does not query the hosted Library; the independent artifact-authoring workflow now separately searches the hosted Library for objectives and focused queries (see the 2026-12-05 update below).

Atom Studio's construction view and Blackboard/Slideshow static capture now share the real Atom Studio renderer. Molecule snapshots use the real Molecule Diagram component and original structured molecule document. Static captures preserve source documents and tool provenance; interactive embeds remain available through the existing iframe infrastructure.

## Representative General Chemistry production sample

The proposed course is **General Chemistry I: Atomic Identity and Reaction Stoichiometry**. Its 14-module semester outline is documented in [`general-chemistry-i-outline.md`](general-chemistry-i-outline.md). The working benchmark is University of Utah CHEM 1210 (2026–27), with UVU CHEM 1210 as a cross-check. The outline separates catalog-recorded evidence from Lycium's proposed sequence and outcomes; it makes no equivalency, endorsement, or accreditation claim.

The review-only sample contains two representative modules and 13 sections:

- Atomic identity, isotopes, ions, average atomic mass, an assignment, a separate self-study assessment, and a presentation summary.
- Balanced equations, mole ratios, mass-to-mass calculations, limiting reactants, yield, an assignment, and a separate self-study assessment.

Its independent artifacts include three presentations (atomic identity, average atomic mass revision 2, and stoichiometry) and four Assessment V1 documents. The stoichiometry assessment includes Library reading and written-response tasks; its written responses are ungraded. The self-study quiz answers are deterministic and remain self-study results, not verified academic grades. The relevant presentations include Atom Studio or Molecule Studio static captures produced from structured native documents, plus interactive tool objects where useful.

Sources currently referenced include LOUIS General Chemistry sections 2.3, 7.3, and 7.4 and NIST chlorine isotope data. LOUIS figure assets with unresolved redistribution exceptions are omitted. The sample's new values and worked calculations were manually checked; for example, 10.0 g Mg gives approximately 16.6 g MgO under the stated excess-oxygen assumption, and the N₂/H₂ limiting-reactant example identifies H₂ as limiting. These checks are not a substitute for independent chemistry faculty review.

The outline lists 14 planned modules spanning measurement, atomic structure, periodicity, nomenclature, bonding, reactions, mole/stoichiometry, gases, thermochemistry, phases, solutions, aqueous reactions, and integrated reasoning. Only the two modules above are materially produced in this checkpoint.

## Quality review

The existing deterministic quality evaluator was extended so artifact-backed slide notes, task descriptions, and assessment evidence contribute to vertical-understanding checks. Its script signal also recognizes common explanatory and calculation language, without imposing a word-count threshold. Targeted tests cover the new artifact evidence paths.

The current sample evaluates at **0.93 overall, `needs_review`** when its referenced artifact documents are resolved into the evaluation payload. Structure, assessment validity, concept/objective metadata, outline coverage, source grounding, media, and specificity pass. Instructional substance scores 0.87 and still flags some introduction/source-context slide notes for human review; vertical understanding scores 0.84 and flags absent benchmark-derived requirement-origin records. These findings are intentionally retained. A reviewer should inspect every deck and answer key before any publication.

## Browser verification

The local production build was served in a browser. The sample course overview and artifact-backed lessons were inspected at desktop (932 × 686) and mobile (390 × 844). The reader had no horizontal overflow at the mobile width. The atomic identity and stoichiometry presentations displayed their notes/transcript, equations, and renderer-produced native atom/molecule visuals. The stoichiometry assignment displayed the nested Library reader and written-response tasks. Browser console error/warning logs were empty.

The direct sample route is review-only and not listed as a published course. Course rendering and embedded artifacts were checked locally; no live hosted production publication was performed.

## Verification run

The final local checks for this checkpoint passed:

- Web unit suite: 74 files, 352 tests.
- API suite: 371 tests, including two artifact-first quality-evaluation regressions.
- TypeScript typecheck, contract suite (24 tests), import boundary guard, and data boundary guard.
- Targeted Playwright E2E: desktop Chromium and mobile Chrome both passed; it checks the artifact-backed lecture and interactive nested Atom Studio task.
- GitHub Pages production export with `NEXT_OUTPUT=export`, `/Lycium` base path, and build identifier: passed. The Pages export verifier passed for all standalone tools, six native embed routes, the review course/unit routes, schemas, and 20 locally hosted Library assets.

## Not completed / publication blockers

- No configured inference provider credentials were available, so artifacts were supervised Codex-authored from selected source evidence and deterministic validators—not output from a live course-generation model. No model/token/cost figures are claimed.
- University of Utah CHEM 1210 catalog metadata and topic coverage are now recorded in the hosted Academic Directory from its official 2026–27 course listing. No current syllabus, granular official learning objectives, or required textbook is recorded; benchmark-derived syllabus requirement origins therefore remain unresolved.
- The local Supabase migration adding artifact discoverability support was not applied to the hosted project, and artifacts/course draft were not persisted or published through production Supabase. Files in the repository are versioned local/static artifacts marked `discoverable: false`.
- The full 14-module chemistry course is not produced. The two-module sample demonstrates the integration path only.
- Human chemistry/editorial review and a configured live generation run remain required before production publication.
