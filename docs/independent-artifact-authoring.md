# Independent artifact authoring — 2026-12-05

## Workflow

Lycium exposes separate callable authoring routes while reusing its active verified provider profile, model adapter, Library, renderer contracts, and existing artifact store:

- `POST /v1/authoring/presentations` returns a validated Slideshow V1 document.
- `POST /v1/authoring/assessments` returns a schema-validated Assessment V1 document, including deterministic answer-key checks for quizzes.

Neither request requires course or presentation IDs. Optional course context and actual instructional artifacts tune the output only. Course stage generation now delegates lesson and Apply artifact authoring to these same functions, then retains the document transiently for quality review and course assembly. The existing publication workflow stores independent artifacts and writes exact IDs/revisions into course wrappers.

The shared standalone authoring panel calls these routes. Anonymous output is saved locally; when a verified Supabase session is present, output is also saved as a private, non-discoverable hosted draft. Authors explicitly publish after review. Artifact permissions and catalog discoverability remain separate. Course publication validates that each referenced public artifact revision exists before storing the course version.

Authoring accepts focused Library search terms, objectives, source context, readings, and instructional artifacts. It calls the existing hosted `search_library` RPC with current-publication semantics, deduplicates passages, limits result counts and passage size, and returns stable publication/edition/section/page and licensing citations. If Library retrieval is unconfigured or unavailable, the response may have no Library passages; this is a retrieval limitation, not evidence that no source exists. No second search index is introduced.

Focused operational instructions live in `skills/presentation-generation/SKILL.md` and `skills/assessment-generation/SKILL.md`. The course-generation skill delegates format-specific authoring to them. The quiz generator uses the canonical renderer format (`task.data.questions` and zero-based `answers` indexes), and deterministic validation rejects unsupported legacy question shapes.

## Demonstration artifacts

Bounded live generation through the configured `local-model` provider (`kimi-k2.6:cloud`) produced:

- Standalone review presentation `standalone-limiting-reactants-yield-review`, hosted revision 1.
- Standalone practice assessment `standalone-limiting-reactants-yield-practice`, hosted revision 1.

Both are public-readable but `discoverable=false`; neither depends on a Lycium course. The presentation contains eight instructional slides with substantive scripts and five OpenStax Chemistry citations. The assessment contains six deterministic questions with two cited passages. Model usage counters were empty, so no token or cost estimate is reported.

The first generated deck and quiz did not pass review/validation. They were withdrawn from public visibility and hidden from discovery; their immutable history was not overwritten. A corrected deck was reviewed for chemical calculations and wording, including the limiting reactant and 82.5% yield. This is a documented manual editorial intervention, not a claim that live output was publication-ready. All six assessment keys were inspected and the browser result was 6/6 (100%), explicitly labeled self-study and not an independently verified academic grade.

The hosted artifact discoverability migration was applied. The missing artifact revisions referenced by the existing published chemistry course were imported idempotently, and the hosted integrity assertion passed for course `chemistry-atomic-structure-isotopes-demo`, revision 12. No immutable revision was overwritten. Existing course revisions remain resolvable.

## Verification and limitations

- API unit/route tests exercise independent requests, Library citation mapping, both document validators, repair behavior, and invalid quiz-shape rejection.
- Local browser verification opened the standalone presentation and assessment directly from their hosted IDs/revisions. It rendered the complete assessment, submitted all six answers, displayed 100%, and identified the result as self-study.
- Anonymous navigation to public Lycium pages remained available. Anonymous assessment completion was stored locally as designed.
- A signed-in course-draft reuse of these two newly generated artifacts was **not** demonstrated. This browser context had no authenticated author session, and the course-draft RPC enforces owner authentication. No RLS bypass or service-role impersonation was used. The existing hosted course revision 12 integrity check covers its already referenced artifacts, not these new standalone artifacts.
- Hosted deployment of the current source and post-deployment browser verification still require the committed code to pass CI and publish. The old process on localhost:5001 served a stale build; verification used the current app on localhost:5002.
- The assessment player produced and saved a local self-study attempt; persistent authenticated learner-attempt storage is outside the scope of this authoring milestone.
- The first provider response had no usage data. No inference cost was available.

The standalone authoring and artifact persistence paths are implemented. Remaining acceptance work is an owner-authenticated course draft that pins these exact two revisions, followed by deployed verification of the pushed commit.
