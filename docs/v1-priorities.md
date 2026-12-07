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

## Artifact-first course composition

Slideshow owns teacher-directed presentations and their slide scripts. Assessments owns learner-directed tasks, including quizzes, practicals, written responses, and configured reading/video assignments. Both applications save owner-only drafts and publish immutable, versioned artifacts. New course publications reference those revisions; older inline snapshots remain supported while content is migrated naturally.

Course generation uses the existing staged workflow as three instructional handoffs: curriculum structure and source coverage; Slideshow instruction grounded in that plan and Library evidence; then Assessments based on the actual preceding slides, scripts, readings, worked examples, objectives, and prior assignments. Existing validation, quality gates, persistence, and review remain authoritative. Do not introduce a competing orchestration engine.

The shared iframe host remains the integration mechanism for course → Slideshow/Assessment → scientific instrument composition. Reader and Video Player are reused for bounded assignments and emit progress/completion events without claiming comprehension. Assessment self-study results remain distinct from verified academic grades.

## Lecture quality roadmap

The learner-facing Lecture Player is a current product priority: all visual backends must converge on one conventional virtual-video experience through the existing controller. Narration must be produced and validated during lecture production, then delivered as a versioned artifact so learners do not need provider accounts. Do not build a second playback system.

- **Reference lectures.** Review a small set of chemistry lectures against the [lecture quality standard](course-production/lecture-quality-standard.md). Prioritize correcting the explanation, pacing, visual sequence, and scientific representations before scaling production.
- **Narration and alignment.** Compare voices through actual listening; then establish provider-neutral production generation, reviewed pronunciation, authoritative sentence/scene timing, versioned audio assets, and learner-independent delivery. Track verified work in the [narration checklist](course-production/lecture-narration-checklist.md).
- **Rendered lecture evaluation.** Begin with agent and human review of the actual scene sequence. Add repeatable rendered playback capture, cue and narration alignment checks where timing is available, and comparison against pinned reference revisions. Use findings to guide tool and authoring work. Record teaching and linear viewing evidence separately from structural validation. Acceptance includes a native-to-video replacement comparison against the [unified playback contract](architecture/unified-lecture-playback.md). [Native tools and lecture player implementation plan](course-production/native-tools-and-lecture-player-plan.md)
- **Future lecture-to-video export.** Schedule after reviewed lectures demonstrate strong linear teaching value. Reuse native playback and rendering for deterministic timing, frame-accurate state and animation reconstruction, synchronized audio, clean fixed-resolution output, subtitles, chapters, and redistribution checks. [Export requirements](course-production/lecture-quality-standard.md#capability-and-roadmap-boundary)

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

### Independent artifact authoring update — 2026-12-05

- Separate presentation and assessment authoring routes and focused skills now reuse the configured model provider, hosted Library search, renderer validators, and independent artifact repository. The course workflow delegates slide and assessment authoring to those same callables.
- The hosted discoverability migration has been applied, the previously missing revisions used by published chemistry course v12 are restored, and its artifact-reference integrity assertion passes.
- Independent limiting-reactants review artifacts exist as hosted public-but-nondiscoverable revision 1: one Slideshow and one Assessment. The assessment was browser-completed for 6/6 (100%) and clearly recorded as unverified self-study. Live generation was available; response usage metadata was empty.
- A newly authenticated course draft pinning those two new artifact IDs/revisions has not been created. Owner-only draft persistence correctly requires an author session. The existing published course was not altered.
- See [`independent-artifact-authoring.md`](independent-artifact-authoring.md) for implementation, human edits, verification, and remaining blockers.

- GitHub Pages deploys the static Next.js frontend; the hosted Library reads publication data and licensed original artifacts from Supabase.
- The Academic Directory schema and source-backed generation, course editing, scientific tools, Blackboard, Slideshow, practice, and assessment components already exist in varying levels of completion.
- Local course catalogs are normally empty; the artifact-first General Chemistry production sample is an explicit `ready_for_review` exception and must not be treated as a published course.
- The hosted Academic Directory links its proposed BYU CHEM 105 topical resource to the published atomic-structure module. The UI labels it as partial and not institutionally endorsed.
- A persistent publishing workflow validates the course fixture, stores course revisions, publishes the reviewed revision, and checks anonymous directory/course access. Owner-authenticated draft editing still requires a signed-in account to verify end to end.
- Course activities and slide objects use a shared literal-iframe embedding host with chrome-free static routes, logical application viewports, proportional whole-frame scaling, bounded state messaging, and monotonic nested permissions. The host lazy-loads the selected application, and Slideshow renders only the active slide's live application objects.
- Slideshow and Assessment support owner-authenticated hosted drafts and immutable published revisions. Course publishing can turn working document snapshots into independent public artifacts and store only the selected artifact references; legacy course snapshots continue to render. The API passes artifact documents transiently to quality review without storing duplicate course content.
- Reader and Video Player support full, position, and bounded excerpt/clip modes through the shared embed protocol, with relative progress and completion events. Reading/viewing completion is not evidence of comprehension.
- Slide notes are exposed as the active lecture transcript; native Periodic Table and Atom Studio demonstrations can appear as actual slide objects.
- The atomic-structure demonstration now includes four teaching lessons, Library and NIST references, native interactive activities, a randomized practice bank, a separate assessment, and a summary. It remains a focused module rather than a full chemistry course.
- Practice and assessment attempts currently use the existing browser-local progress storage. They are not durable student records and do not synchronize across accounts or devices.
- The active generation pipeline receives the renderer-backed activity formats and validation fixture coverage. Live model generation was not verified in the local environment because the local API/model service was unavailable; fixture validation is not evidence of live generation.

## Multimedia lecture checkpoint — 2026-12-04

- The average-atomic-mass lesson is presentation-first, with a 13-slide, source-referenced lecture snapshot pinned at revision 1 in the course document. It includes a live chlorine Periodic Table slide and teaches isotope weighting through data inspection, abundance checks, products, summation, and reasonableness checks. The atomic-identity deck is also pinned and includes Periodic Table and Atom Studio slide objects. Scripts use each slide's `notes` field as the learner transcript.
- The course lecture player supports previous/next, slide selection, restart, transcript visibility, keyboard navigation, expanded/fullscreen mode where the browser supports it, and Quick Tools. The optional calculator input is supplied by the lecture block.
- A public `/embed/periodic-table/` route is available for static embedding without authentication; the documented GitHub Pages iframe is verified by browser tests after the deployment containing it is published.
- Deterministic contract/unit tests and browser checks are still pending. This local reference revision is not yet evidence of an owner-authored hosted course publication or a successful live generation run. Narration, timed captions, synchronized video, and progressive Blackboard playback remain deferred.

## Acceptance direction

The V1 stack is complete when a learner can use Lycium's chemistry course from discovery through course materials, lessons, interactive scientific work, practice, assessment, and progress persistence. Feature completeness is evaluated across that workflow, not by optimizing isolated components.

## Verified course integration checkpoint — 2026-12-03

- The published BYU CHEM 105 mapping is explicitly marked proposed and partial; it links to this focused module without implying course equivalence or institutional endorsement.
- The deployed module contains four instructional lessons, a summary, a Slideshow, four interactive tool instances, randomized practice, and a separate assessment. It remains a demonstration module, not a complete semester course.
- The course links to the stable OpenStax Chemistry section 2.3 Library URL and NIST chlorine isotope data. The Library link opened the locally hosted original PDF at the cited page (PDF page 86).
- Embedded Periodic Table, Atom Studio, Element Lookup, and Scientific Calculator use their existing instrument components. In the live course, adding a neutron changed the carbon activity from C-12 to C-13 and updated its calculated mass number. The built-in chemistry Slideshow rendered through the existing slide-object renderer and advanced between slides.
- Hosted learner verification completed on the deployed course: 8/8 randomized practice answers graded correct; the 10-question assessment graded 10/10 and passed its 70% threshold. A direct assessment URL survived refresh, restoring completed statuses and the recorded score from browser-local progress storage.
- The authoring browser suite passed 16/16 cases across desktop and mobile, covering local draft edits, source references, adding/saving native tools and Slideshow references, quiz edits, and cancel/reload behavior. Atom activity authoring also covers choosing assistance modes and suppressing the answer summary in assessment mode.
- GitHub Actions successfully imported the Academic Directory twice, validated the course fixture, saved/retrieved/revised/published a course revision, verified anonymous access, and deployed GitHub Pages for commit `4445c7cd`. A hosted route check then found that a stale configured course catalog entry shadowed the newer hosted revision. Commit `562ccae9` changes course discovery to prefer the hosted revision for a matching course key; its GitHub Pages build/deploy and commit-prefix guard succeeded. After deployment, the public course route loaded the seven-section, version-4 course, and the Academic Directory's BYU CHEM 105 details displayed the proposed partial mapping and a working course link.
- Overall CI remains red for failures already present on parent commit `c1d21e57`: the API suite has six generation-resume tests that require an active agent API key absent in CI (345 other API tests passed), and the code-size guard flags many existing over-budget files. These failures do not block course publication or Pages deployment. The live model itself was not invoked; passing generation-evaluation scenarios are not evidence of live generation.
- Browser verification used the hosted UI at desktop and representative mobile sizes, including direct course navigation, refresh, section changes, interactive atom construction, Slideshow navigation, Library page navigation, practice, assessment, and the Academic Directory mapping. Initial catalog loading can take a few seconds; after it settles, the BYU CHEM 105 mapping appears. The browser console showed warnings that the optional AI settings and active course-generation run could not be fetched from the static Pages deployment's unavailable API endpoint; course reading and learner activities continued to work.
- Remaining V1 work includes live model generation and review of directly authored mixed-task Assessment documents, publishing independently stored artifacts for the reference chemistry course, and authoring a complete chemistry course beyond the existing demonstration module.

## Course production checkpoint

Section planning now carries instructional methods into section fill through the existing generation outline. Plans can also preserve supplied capability gaps for review. The content-format catalog continues to define which methods have renderer support. The production milestone still requires Academic Directory and Library evidence in generation requests, versioned presentation references, parameterized practice integration, and a reviewed chemistry outline and representative module.

The generation form can resolve explicit official catalog links to Academic Directory evidence and accept focused Library search links as source excerpts. The artifact-first production checkpoint below supersedes this earlier checkpoint for presentation references and the representative module. Hosted production runs and the broader parameterized-practice pathway remain separate verification work.

## Artifact-first production checkpoint — 2026-12-05

- New V1 generation, module assembly, assessment authoring, source-integrity review, and course validation use `independent-artifacts-v1`: Learn sections carry Slideshow artifacts and Apply sections carry Assessment V1 artifacts. Legacy block rendering remains supported. Course publication evaluates transient artifact documents and stores exact published artifact revisions in the wrapper.
- The stage source-context selector scans the full supplied source text while retaining only the best bounded excerpts. Regression coverage places the only matching passage beyond the earlier 220-chunk cutoff. It still selects among source records supplied to a generation run; it does not perform a fresh hosted Library search by itself.
- A review-only General Chemistry sample is available at a direct course route. It contains two representative modules, three presentations (atomic identity, average atomic mass revision 2, and stoichiometry), and four independent Assessment documents. It is supervised agent-authored with deterministic contract checks, not a live model-generated or hosted-published course.
- Atom Studio and Molecule Studio visuals use their actual document models and renderer components for clean static exports. The presentations also contain interactive native-app embeddings. Source documents and renderer provenance are retained with the artifact data.
- Course-generated artifacts are marked non-discoverable. This branch includes local migration and frontend support for the `discoverable` field; the production Supabase migration was not applied from this environment.
- The sample is not a complete semester course. Live model generation, production Supabase persistence/publication, and the full General Chemistry curriculum remain outstanding. No institutional equivalency, endorsement, or verified grade is claimed.
