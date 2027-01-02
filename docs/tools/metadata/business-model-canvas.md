---
tool: business-model-canvas
name: "Business Model Canvas"
classification: utility
subject: "Business & Finance"
route: /utilities/business-model-canvas
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-25
---

# Business Model Canvas

## External references

- [Canvanizer](https://canvanizer.com/new/business-model-canvas) (competitive; first-party page reviewed 2026-12-27, not executed). Structured nine-block canvas creation; maintain all blocks while improving readable inline editing and exports.
- [Miro Business Model Canvas](https://miro.com/templates/business-model-canvas/) (visual/workflow; first-party page reviewed 2026-12-27, not executed). Canvas templates organize ideas into distinct sections; benchmark clear hierarchy and editable note placement.
- [Strategyzer](https://www.strategyzer.com/library/the-business-model-canvas) (workflow; first-party page reviewed 2026-12-27, not executed). Canonical canvas and iterative hypothesis validation; consider dated versions and explicit evidence notes rather than only static summaries.

- [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) — Documents browser-local persistence and origin scope.

## 2026-12-16 compact utility refinement

Adds JSON import/export and a responsive block grid. Local persistence waits for hydration.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.

## External product references (reviewed 2026-12-25)

- [Strategyzer Business Model Canvas](https://www.strategyzer.com/library/the-business-model-canvas) (method/workflow reference): nine blocks form a one-page picture rather than independent generic form entries.
- [Miro Business Model Canvas template](https://miro.com/templates/business-model-canvas/) and [Miro developer workflow guide](https://developers.miro.com/docs/miro-mcp-get-started) (external software reference): group partners/activities/resources, central offer, channels/relationships/customer segments and bottom financing.
- Documentation only; no authenticated template operated, no graphics or code reproduced.

## Open-source implementations

- Reference only: [flyingwebie canvas grid](https://github.com/flyingwebie/business-model-canvas/blob/782f3fcd1116013b62571e24d9c41a155153a7a9/components/canvas-grid.tsx), revision 782f3fc reviewed 2026-12-25. Existing React Markdown/Next.js grid and tabs are useful context but would introduce new UI/data structures while Lycium already has editable nine-section data and exports. [README](https://github.com/flyingwebie/business-model-canvas/blob/782f3fcd1116013b62571e24d9c41a155153a7a9/README.md) claims MIT; no standalone license file found in the reviewed tree, so redistribution terms UNVERIFIED. No reuse/fork/dependencies; security and test coverage not audited. Scoped CSS container layout uses existing Lycium tokens and unchanged underlying fields.

## 2026-12-25 scoped acceptance

Wide canvas arranges the existing nine sections by their conceptual relationships; constrained containers render readable one/two-column form layout. Retains the existing keys, local edits and both exports. Desktop/Pixel 7 scoped production-mode component browser layout and reload checks passed. Rendered fixture inspection exposed the existing 500px standalone workspace cap; a scoped width override now makes the relational layout reachable (1,158px measured at 1,280px viewport, and 354px at 412px viewport; no document overflow). Native route/Quick Tools, deployment and hosted visual evidence remain pending. Next: review rendered native compact and wide layout and consider a dedicated shareable overview only after that review.


## 2026-12-28 scoped workflow refinement

Existing Strategyzer/Miro workflow references and prior source-only research suffice. Source review found blank canvas exports could not be imported, malformed mixed-type imports silently erased sections, and importing replaced the unsaved canvas without recovery. Canonical exports include all nine keys and reject type-invalid imports before modifying state; successful imports offer one-step undo until subsequent edits. Native file input, browser-local persistence and existing model reused; no source/dependency adoption. Route coverage attempts blank round-trip, invalid import preservation, undo and reload; production verification pending.


## 2027-01-02 scoped workflow refinement

Existing Strategyzer/Miro/Canvanizer references and prior pinned flyingwebie reference-only review remain sufficient. Repeated ideation required manually erasing all nine sections; a Clear canvas action now starts a blank canvas and offers immediate undo using the existing import-recovery pattern. Preserves nine section keys, state and portability; no dependency/source adoption. Next: assess named independent canvas drafts before expanding storage.

Evidence: source-inspected against main; focused model suites 49/49 passed (where applicable), dedicated user-facing route regression in `e2e/jan2-business.spec.ts` prepared for integrated desktop/mobile verification. No maturity or score changes; production verification pending.
