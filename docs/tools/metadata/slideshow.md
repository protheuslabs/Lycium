---
tool: slideshow
name: "Slideshow"
classification: studio
subject: "Creative"
route: /tools/slideshow
priority: flagship-candidate
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Slideshow

## Purpose and users

Build presentations with scientific illustrations. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Excalidraw getting started](https://plus.excalidraw.com/how-to-start) — Study shortcut discoverability, fast canvas creation, and low-friction export/share; do not copy visual assets or conflate collaboration with local documents.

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

- 2026-12-07 — Fixed hydration mismatches in template and saved-slide previews by deriving deterministic preview-only identities. Verified by the Slideshow hydration browser check on desktop and mobile, the deterministic model unit test, all 503 web unit tests, and TypeScript. Saved document identity remains unchanged. Follow-up audit found desktop live Atom embedding, mobile PDF import, and mobile speaker-note interaction failures in the broader E2E run; investigate those independently.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Prioritize the three unresolved browser findings above, then choose another bounded improvement only when evidence supports it.
