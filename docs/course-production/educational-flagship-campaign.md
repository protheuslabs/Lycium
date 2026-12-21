# Educational flagship campaign

## Checkpoint A — audit and scope

The first review candidate is **Average atomic mass as a weighted mean**. It has a bounded calculation, a prediction, a native worked derivation and a transferable inverse problem. It builds on the existing course's isotope lesson. The existing Electronic Structure and Periodicity lecture remains a separate benchmark, with Atom Studio and Blackboard scenes. Its published revision is unchanged.

The course wrapper owns sequence and references; Slideshow owns editable scenes, scripts and native cues. The existing Lecture Player owns playback, transcript, captions and seeking. Library supplies versioned source references and original reading access. Speech Studio's shared runtime provides optional browser narration. Practice and Assessment supply separate learner tasks and grading. Native instrument embeddings use the existing permission boundary. Code Studio is an available demonstration fallback, although a numerical visualization here does not need executable code.

The deployed hosted chemistry course returned “Courses couldn't be loaded” during a Chromium visit on 2026-12-19. The browser also reported refused requests to the local API at 127.0.0.1:8000. Those requests concern settings and generation history; they do not establish the cause of the hosted course failure. The local static course was usable for review. No production configuration was changed.

## Checkpoint B — review candidate

The editable [revision 3 draft](drafts/average-atomic-mass-revision-3.json) derives from revision 2. It is not published or pinned by the course. Rebuild with `node scripts/course-production/build-average-mass-review.mjs`. The script preserves the published source revision and writes only the draft. The existing 13 chapter slots are retained. The sequence moves from the chlorine question through isotope counts, relative abundance, weighted products, range checks, a transfer problem and an inverse calculation.

The source data were checked against [NIST chlorine isotopic compositions](https://physics.nist.gov/cgi-bin/Compositions/stand_alone.pl?ele=Cl). The worked calculation uses rounded masses and representative fractions, giving 35.45293492 u. Natural compositions vary. The course's LOUIS source record is retained with edition and attribution. The hypothetical transfer example is labeled as such.

The Blackboard scene reveals the two products and their sum at authored narration boundaries. It uses complete native document states, allowing backward seeks to restore the earlier scene. The existing Periodic Table and atomic diagrams remain native. No learner manipulation is required for the calculation.

A local macOS Samantha synthesis at rate 135 produced 603.44 seconds of audio. This measures that voice and script only. It does not establish Kokoro duration, pronunciation quality, cue synchronization or a ten-minute uninterrupted browser run. Headless Chromium reported no WebGPU adapter for Kokoro. A human listening review is still required.

## Review evidence and limits

| Dimension | Evidence and open review |
| --- | --- |
| Subject accuracy | NIST data and the two worked calculations checked; the inverse is valid for two masses. A separate agent reviewed the arithmetic and identified the need to qualify the closer-isotope test for two distinct masses. The script now states that condition. Human subject review remains pending. |
| Explanation clarity | Opening question, fraction conversion, products, range check and inverse are explicit. Review narration aloud for accessibility and pacing. |
| Visual communication | Native scene previews inspected at desktop and mobile. Small labels in the dense periodic-table view and on mobile remain a concern. |
| Instructional sequencing | A separate agent found the progression from prediction through calculation to transfer coherent. Human editorial review remains pending. |
| Demonstration effectiveness | Browser tests verify Blackboard content appears and is removed when seeking backward. Full audiovisual synchronization remains unverified. |
| Narration and synchronization | Local speech duration measured; browser-generated audio and pronunciation need an uninterrupted listening pass. |
| Accessibility | Desktop/mobile navigation tested. Screen-reader, keyboard-only, reduced-motion and full contrast review remain open. |

No aggregate score or maturity level is assigned. The rubric in [the lecture standard](lecture-quality-standard.md) requires independent evidence and critical defects block approval. Agent inspection is not human editorial approval or evidence of learner outcomes.

The optional `evaluateLectureReview` helper in
`scripts/course-production/lecture-review.mjs` applies the campaign's
25/20/15/15/10/10/5 weighting to accuracy, clarity, visual communication,
sequencing, demonstrations, narration and accessibility. Each dimension needs
an evidence-backed 0–4 score. Missing evidence leaves the aggregate unavailable.
Unresolved critical findings, any dimension below 3, missing assessment
alignment or missing human editorial approval block eligibility for publication
review. The helper records a decision supplied by a reviewer and does not
publish or independently verify that review.

## Verification

- Native schema, script concatenation, source presence, arithmetic and cue restoration are covered by `averageMassReview.test.ts`.
- `node --test scripts/course-production/inspect-lecture.test.mjs` checks structural triage. Run `node scripts/course-production/inspect-lecture.mjs docs/course-production/drafts/average-atomic-mass-revision-3.json` for the report. Small-text and bounds findings are review candidates. The inspector does not certify layout, overlap, science or learning quality.
- `e2e/average-mass-review.spec.ts` previews the draft by substituting the course's revision-2 response in the test only. Chromium desktop and mobile verify the nested board and reverse seeking. This is not a hosted publication test.
- Rendered scenes were inspected in Chromium. The preview exposed the old dark opening labels, which were corrected. Native embedded views require their own readiness checks before screenshot capture.
- Browser visual review and script review do not replace independent editorial approval. The course remains pinned to the previous revision.

## Learning unit candidates

The [guided assignment](drafts/average-mass-assignment-review.json) and
[self-study assessment](drafts/average-mass-assessment-review.json) are separate
validated Assessment documents. They remain unlisted drafts. The assessment
uses different numbers from the practice. The independent agent found the keys
correct but noted that selected responses establish recognition rather than
independent calculation or explanation. The assignment includes a written
explanation. Consider a supported constructed-response assessment before approval. Neither has been published or
linked into the course.

| Outcome | Evidence |
| --- | --- |
| Distinguish isotope mass and mass number | Lecture scenes 3 and 5; practice question 1 |
| Calculate a normalized weighted mean | Scenes 4, 7–9 and 11; practice questions 2–3; self-study questions 1 and 3 |
| Check range and infer abundance | Scenes 10 and 12; practice questions 4–5 and written explanation; self-study questions 2, 4–5 |

Assigned reading is [LOUIS General Chemistry, edition 2022 revision 4, section 2.3](https://protheuslabs.github.io/Lycium/library/?book=louis-general-chemistry-science-majors&edition=louis-general-chemistry-2022-7522fe2bf68a59bc338c834f6cd27d5a5f68584e69e54d81673d9288cc222605-r4&section=louis-7522fe2bf68a59bc338c834f6cd27d5a5f68584e69e54d81673d9288cc222605-r4-section-2-3).
Review the reading's availability and any edition-specific licensing before
publishing the unit.

## Repeatable production workflow

1. Pin the target course, objective, prerequisite, source edition and rights. Retrieve relevant sections and record gaps.
2. Plan each scene's question, visual, spoken explanation, prediction and evidence. Select existing native tools only when they explain the concept.
3. Author a native Slideshow revision with stable object lineages, complete scripts and explicit cue endpoints. Validate the document using the existing Slideshow parser.
4. Run structural triage and inspect actual rendered scenes. Review notation, units, contrast, cropping, source attribution and visual continuity. Record fixes and time spent.
5. Listen to the intended narration through the learner player, seek backward and forward, and check captions, pauses, speed, reduced motion and mobile behavior. Record measured audio duration and interruptions.
6. Have a separate reviewer assess accuracy and teaching quality. Resolve critical defects. Align readings, practice and assessment to taught objectives and use deterministic grading where supported.
7. Publish the approved immutable revision through the existing workflow, update the course reference, and verify the deployed learner experience. Obtain approval before broad public release.

Track authoring and engineering time, review iterations, reuse, narration generation time, rendering time and defects per revision. Record learner feedback only when actually collected.

## Remaining checkpoints

- **C:** Verify the periodic-table and Blackboard views after their nested frames have fully loaded; investigate mobile legibility and WebGPU narration availability.
- **D:** Verify the assigned reading in the deployed Library and obtain human approval of the revised lecture, assignment and self-study assessment.
- **E:** Produce a second independently reviewed lecture and compare production effort and review defects.
- **F:** Complete General Chemistry I module by module against the [scope proposal](general-chemistry-i-outline.md). The full course is not complete.
