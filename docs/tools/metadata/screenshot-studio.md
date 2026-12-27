---
tool: screenshot-studio
name: "Screenshot Studio"
classification: utility
subject: "Study & Teaching"
route: /utilities/screenshot-studio
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-27
---

# Screenshot Studio

## 2026-12-16 scoped refinement

- Added optional shadow rendering and image-size validation.
- Added a compact shadow control and clear image errors.
- Targeted ESLint passed. The full TypeScript check was stopped under resource contention. Browser image export remains unverified.

## 2026-12-27 focused workflow improvements

Latest asynchronous upload wins, invalid files get explicit feedback, and worst-case padded canvas dimensions are bounded; output shows actual pixel dimensions, downloads use source-derived names, and PNG encoding uses Blob with failure feedback.

Quality dimensions: Reliability, usability, interoperability. Browser-specific canvas maximums vary; no new dependency. All processing remains browser-local except the previewed site itself. Candidate deterministic and actual-route browser regression coverage: `dec27-design.test.ts` (model cases) and `e2e/dec27-design.spec.ts`. No score or maturity promotion; integrated verification pending.

Reference review (product workflow docs, not hands-on): [Screenshot.Rocks](https://screenshot.rocks/screenshot-mockup-generator/) shows size-specific export and local processing; [Ray.so](https://ray.so/) presents padding/background and export for code images; [MDN Canvas encoding](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob) documents Blob export and null failure. Retain existing native Canvas implementation; no third-party code copied.
