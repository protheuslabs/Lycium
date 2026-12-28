---
tool: slideshow
name: "Slideshow"
classification: studio
subject: "Creative"
route: /tools/slideshow
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_substantive_review: not-recorded
---

# Slideshow

## Purpose and users

Build presentations with scientific illustrations. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Adobe Express](https://www.adobe.com/express/) — **documentation reference, reviewed 2026-12-28.** visual design reference for composing and exporting presentation graphics. Compare layout and asset controls.

- [Microsoft PowerPoint views](https://support.microsoft.com/en-us/powerpoint/training/choose-the-right-view-for-the-task-in-powerpoint) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Slide thumbnails, sorter, notes and presenter display; benchmark rearrangement and separation of editing versus presenting.
- [Google Slides presentation](https://support.google.com/docs/answer/1696787?hl=en-en) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Fullscreen, separate speaker notes and automatic advancement; benchmark playback controls and readable transcript without exposing authoring controls.
- [Apple Keynote presenter notes](https://support.apple.com/guide/keynote/add-and-view-presenter-notes-tand1a4ee7c/mac) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Notes pane, formatting and slide indicators for notes; show script presence and convenient rehearsal.
- [LibreOffice Impress Presenter Console](https://help.libreoffice.org/latest/en-US/text/simpress/guide/presenter_console.html) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Current slide, next slide, notes and sorter modes; benchmark navigation feedback, private author notes and elapsed-time visibility.

- [Excalidraw getting started](https://plus.excalidraw.com/how-to-start) — Study shortcut discoverability, fast canvas creation, and low-friction export/share; do not copy visual assets or conflate collaboration with local documents.

- [reveal.js fragments](https://revealjs.com/fragments/) — Technical/workflow reference for stepwise web presentations: reveal items in a prescribed sequence with events at visibility changes; compare deterministic backward/forward cue navigation and transition state.
- [Slidev interface](https://sli.dev/guide/ui) — Developer/educator workflow reference: separate play, presenter and overview views, direct slide URLs, next-step preview and batch notes editing. Benchmark cue preview and direct navigation without replacing the visual authoring surface with Markdown.
- [H5P Course Presentation](https://h5p.org/presentation) — Competitive educational workflow: interactive slide content, multimedia and embedded question types assembled in a visual editor; compare lesson comprehension checks only where appropriate, not a requirement to clone interactive grading into a noninteractive lesson player.
- [ClassPoint teaching workflow](https://www.classpoint.io/blog/classpoint-tutorial-getting-started) — Classroom interaction reference: pen annotations, movable slide objects and embedded questions. Benchmark educator-facing rehearsal and presentation workflows, without exposing author controls in a learner playback view.

### Implementation-aware comparison (2026-12-28)

Nine distinct product references, spanning general presentation editors, teaching workflow and web playback. Public first-party documentation/product descriptions reviewed, not hands-on executed. Quality profile remains unevaluated; no maturity promotion.

| Workflow | Source observation (not runtime verification) | Benchmark and proposed acceptance |
| --- | --- | --- |
| P1: Reliable import/save/reopen | `Slideshow.tsx` invokes `presentationImport.ts` for JSON, PPTX and PDF; imports resolve conflicting IDs with rekeying; `slideshowStore.ts` manages saved decks | PowerPoint/Impress: import a mixed slide deck containing native text, images and a PDF page, verify warnings for conversion limitations, reorder, save, reopen and retain editability where supported. Extend slideshow-import.spec.ts and slideshowModel.test.ts. Do not imply PDF image import is editable native slide reconstruction. |
| P1: Stepwise scientific lecture | `lectureScene.ts`, `lectureTimeline.ts`, `Slideshow.tsx` and `SlideObjectView.tsx` already model lecture sentences, cues and scientific visuals; history contains a desktop Atom embed issue to recheck | reveal.js/Slidev: seek ahead then backward to the same timestamp/cue in an Atom/Particle lecture; assert expected scientific state, caption/notes and playback location agree, including paused/resumed playback. Run lecture-timeline.spec.ts, slideshow-playback.spec.ts and slideshow-scientific-content.spec.ts on desktop/mobile. Retain learner player controls; no public scope expansion. |
| P2: Authoring polish | Existing slide sorter, notes summary and contextual inspector in `SlideshowInspector.tsx`; native embeds use shared sandbox handoff | PowerPoint/Keynote: arrange three slides, select two, group/duplicate or reorder, then enter present and return with active slide and unsaved edit intact. Check keyboard-only operation, phone inspector, dark/light contrast and notes visibility. Extend slideshow-editing.spec.ts; evidence before/after screenshots. |

Reuse first: shared primitive catalog entries for PDF viewing/import (pdfjs-dist), SVC-08 SVG/canvas, and SVC-09 cross-tool artifact handoff already support scientific decks. Keep existing model, native scene transitions and notes. Course-player and learner platform behaviors remain unchanged in this review.

## Open-Source Implementations

- **reveal.js** — [source repository](https://github.com/hakimel/reveal.js), reviewed tag 5.2.1 / commit `25e52e26af09933a98afb24cfdd3574e9055034d`. [Pinned MIT-style license](https://github.com/hakimel/reveal.js/blob/25e52e26af09933a98afb24cfdd3574e9055034d/LICENSE) permits commercial reuse with copyright and permission notice retained. Candidate locations: [fragment controller](https://github.com/hakimel/reveal.js/blob/25e52e26af09933a98afb24cfdd3574e9055034d/js/controllers/fragments.js), `js/controllers/notes.js`, `plugin/notes/speaker-view.html`; tests `test/test-state.html` and `test/test.html`. Study state restoration, ordered fragments and separation of private notes from audience.
- **Integration decision:** reference-only. Selective reuse could be considered for an isolated state-machine or keyboard-control gap after tests; a replacement rendering library or fork would duplicate the existing typed scientific scene model, import semantics and slide history. Browser HTML/CSS/JS runtime broadly fits, but React embedding, static export, cross-frame focus, reduced motion, current maintenance, security, and dependency/plugin/theme licenses remain unverified. No code copied or dependency adopted. Pin provenance, retain notices and independently benchmark embedded scenes and playback; if later copied/forked, establish upstream change and vulnerability review.

## Verified baseline

- Registered as a studio with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check editing shortcuts, document round-trip, and export clarity; improve the weakest demonstrated workflow. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check document round-tripping, shortcuts, selection/focus, responsive canvas, and reduced motion.
- **Correctness constraints:** Preserve editable source documents and avoid implying a rendered preview is a lossless export.
- **Architecture:** Reuse the current Studio route, document model, and shared tool workspace infrastructure; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/assessments.spec.ts`
- `apps/lycium-web/e2e/lecture-timeline.spec.ts`
- `apps/lycium-web/e2e/manual-course-editing.spec.ts`
- `apps/lycium-web/e2e/multimedia-lecture.spec.ts`
- `apps/lycium-web/e2e/particle-studio.spec.ts`
- `apps/lycium-web/e2e/slideshow-editing.spec.ts`
- `apps/lycium-web/e2e/slideshow-import.spec.ts`
- `apps/lycium-web/e2e/slideshow-playback.spec.ts`
- `apps/lycium-web/e2e/slideshow-scientific-content.spec.ts`
- `apps/lycium-web/e2e/tool-workspace-header.spec.ts`
- `apps/lycium-web/src/components/CourseEditing/courseEditPrimitives.test.ts`
- `apps/lycium-web/src/components/Embedding/embedProtocol.test.ts`
- `apps/lycium-web/src/components/Embedding/embedding.test.ts`
- `apps/lycium-web/src/components/Particle/particleLecture.test.ts`
- `apps/lycium-web/src/components/Slideshow/scientificVisuals.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowApi.test.ts`
- `apps/lycium-web/src/components/Slideshow/slideshowModel.test.ts`
- `apps/lycium-web/src/courseData/persistentDemoCourse.test.ts`
- `apps/lycium-web/src/runtime/educationalArtifactAuthoring.test.ts`
- `apps/lycium-web/src/runtime/persistCourseArtifacts.test.ts`
- `apps/lycium-web/src/runtime/supabaseEducationalArtifactRepository.test.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

- 2026-12-09 — Presentation editor polish: added slide navigator header with count and direct Strip/Grid view switches plus slide title captions, refined central canvas framing and selection count readout, and grouped the contextual inspector (`SlideshowInspector.tsx`) into Transform & Geometry, Typography, Arrange, Layout & Theme, and a dedicated Multi-selection panel with alignment, distribution, grouping, duplicate, and delete controls. Verification: TypeScript, `slideshowModel.test.ts`, and LOC guard pass (live browser execution pending).
- 2026-12-08 — Speaker notes workspace now shows narration word count, estimated minutes at a 140 wpm speaking pace, and sentence count, whether a slide uses structured cues or a plain notes fallback. TypeScript and focused unit tests pass; desktop Chromium verifies both paths.
- 2026-12-08 — Added a grid slide sorter with duplicate/reorder/delete actions and multi-select support in the existing sidebar. Unit tests and TypeScript pass; headless Chromium verified the grid renders with correct actions. Mobile/theme review remains open.
- 2026-12-07 — Fixed hydration mismatches in template and saved-slide previews by deriving deterministic preview-only identities. Verified by the Slideshow hydration browser check on desktop and mobile, the deterministic model unit test, all 503 web unit tests, and TypeScript. Saved document identity remains unchanged. Follow-up mobile audit: the floating inspector obscured text placement and instructional-script controls. Mobile placement now temporarily hides the inspector and restores it after text creation; both script toggles sit above the inspector and hide it while the script is open. TypeScript and three focused mobile browser checks pass (PDF import/draw/unlock and two script interactions). Desktop live Atom embedding remains a separate unresolved browser failure.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Prioritize the unresolved desktop live Atom embedding browser finding, then choose another bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Presentation editor polish — Refine the slide navigator, central canvas and contextual inspector using established presentation-editor conventions.
- [x] Slide sorter — Add a dedicated grid view for selecting, rearranging, duplicating and deleting multiple slides. 2026-12-08 evidence: grid verified in desktop Chromium; mobile/theme review pending.
- [x] Speaker notes workspace — Improve the existing lecture-script editor with a resizable notes pane, word count, estimated narration duration and spoken-text preview. 2026-12-08 evidence: narration summary verified in Chromium; theme/mobile review pending.
