# Lycium V1 delivery priorities

This is the canonical current delivery sequence. It describes what to integrate and finish next, not a requirement to rebuild existing tools. The long-term direction remains in [`VISION.md`](../VISION.md); the retired execution lists are preserved in [`archive/`](./archive/README.md).

## Delivery sequence

1. **Functional Library and agent retrieval.** Keep licensed original artifacts readable from Lycium storage independently of extraction. Make metadata, search results, stable citations, and original-page navigation usable by the reader and programmatic consumers.
2. **Academic Directory.** Connect institution, campus, department, catalog, and catalog-course records to verified public sources and Library publications.
3. **Persistent course database.** Persist authored and generated course documents, versions, publication state, and provenance without coupling them to the browser or repository.
4. **Curriculum mapping.** Link courses to institutional curricula, learning outcomes, prerequisites, and source evidence.
5. **Course authoring and generation.** Reuse existing authoring, Source Index, generation, validation, and review workflows; improve integration where actual end-to-end gaps remain.
6. **Interactive lessons.** Deliver explanations, scientific tools, Blackboard, and Slideshow in course context using the existing instruments.
7. **Practice and assessments.** Reuse the existing practice engines and deterministic validation for supported question types, then connect attempts and outcomes to courses.
8. **Student accounts and persistent progress.** Add identity, authorization, course enrollment, and durable learning state at the service boundary.
9. **Complete chemistry learning experience.** Demonstrate the full journey from finding a chemistry course and its sources through instruction, practice, assessment, and saved progress.

## Working rules

- Prefer integrating functioning components over reimplementing them.
- Complete an end-to-end learner/author workflow before deep refinement of one component.
- Prefer established libraries and hosted services where they satisfy a concrete requirement.
- Keep scientific correctness deterministic where it can be established.
- For Library, original files are canonical reading artifacts; extraction and structured reconstruction are optional enrichments.
- Record non-blocking improvements in the owning component's backlog rather than expanding the active milestone.

## Tool development principles

- Prioritize educational tools with demonstrated demand, using real curricula and recurring learner tasks to guide selection.
- Research established educational websites and institutionally adopted software; borrow familiar interaction conventions while keeping Lycium's own visual identity.
- Keep full studios distinct from compact utilities. Let a studio offer a focused utility view when that is useful, without duplicating its scientific logic.
- Reuse established computational libraries and authoritative scientific datasets instead of rebuilding them without need.
- Make standalone utilities usable without an account where practical.
- Return to this delivery sequence after a bounded tool implementation; let course authoring and learner use determine the next tool work.

## Current implementation facts

- GitHub Pages deploys the static Next.js frontend; the hosted Library reads publication data and licensed original artifacts from Supabase.
- The Academic Directory schema and source-backed generation, course editing, scientific tools, Blackboard, Slideshow, practice, and assessment components already exist in varying levels of completion.
- Local course catalogs intentionally start empty. Manual authoring and generation workflows, rather than TypeScript seed catalogs, create course content.
- The hosted Academic Directory, authenticated owner-draft storage, and trusted server-side course publication are being verified as one integrated workflow. Learner accounts and durable cross-device progress remain separate later milestones.

## Acceptance direction

The V1 stack is complete when a learner can use Lycium's chemistry course from discovery through course materials, lessons, interactive scientific work, practice, assessment, and progress persistence. Feature completeness is evaluated across that workflow, not by optimizing isolated components.
