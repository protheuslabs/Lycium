tool: mind-concept-map
name: "Mind Map and Concept Map"
classification: utility
subject: "Study & Teaching"
route: /utilities/mind-concept-map
priority: high
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-28
---

# Mind Map and Concept Map

## External references

- [React Flow documentation](https://reactflow.dev/) — React node and edge editor used for the interactive canvas.
- [React Flow package](https://www.npmjs.com/package/@xyflow/react) — MIT license; version 13.0.3 supports React and React DOM 18+, including Lycium's React 19.
- [Mind Elixir documentation](https://docs.mind-elixir.com/) — evaluated as a mind-mapping alternative; a hierarchy-focused mind map core does not cover Lycium's shared concept-map workflow with labeled cross-links as directly.

- [MindMeister](https://www.mindmeister.com/) — competitive/workflow; Offers mind and concept mapping; compare discoverable node editing and map navigation, keeping Lycium labeled cross-links and local data.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## Existing capability and dependency audit

- No mind map or concept map exists in the utility registry.
- Orvane's graph model represents functions, datasets, and coordinates rather than ideas and propositions. Slideshow is a presentation editor with a different document and lifecycle.
- `@xyflow/react` supplies the interactive node canvas, touch and keyboard interactions, zoom, pan, minimap, and connection handling. Its MIT license and React 19 compatibility were checked before installation.
- Mind and concept views use one local graph model. Mind maps emphasize branches; concept maps make proposition labels and cross-links prominent.

## Product scope

Create a browser-local map with editable idea nodes, labeled hierarchical relationships, additional cross-links, two layouts, drag-to-arrange, and a parallel accessible idea list and form controls. No login or cloud sync is required.

## Acceptance evidence

- Deterministic model tests cover layout variants, node and link validation, link edits/deletion, subtree removal, and malformed storage repair.
- Browser checks cover direct route, Quick Tools, persistence, desktop/mobile, light/dark, and rendered canvas behavior.

## Improvement history

Implemented 2026-12-07 using React Flow 13.0.3. See the Study Productivity Expansion checklist for model, browser, type, metadata, and rendered-review results.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add multiple named, saved maps with a project picker. Expand toward a dedicated mapping Studio as the workflow develops.


## 2026-12-28 focused workflow repairs

Existing React Flow and MindMeister references motivate stable nested relationship editing. The normalizer previously flattened all nested parent links on every edit/reload and removed nodes when a label was temporarily cleared; preserves valid parent chains and blank intermediate editing labels while repairing missing/cyclic links. Project picker labels now update immediately on title edits and deleted-branch/link selections are reconciled. Local storage only; collaborative and export parity remains unverified.

Reused adequate dated references from this record and existing local model/UI primitives; bounded repairs only, no external source or dependency adoption. No maturity/score change. Targeted regression cases in `dec28-studios.spec.ts` and model checks in `dec28-studios.test.ts`; production verification pending the combined release.


## 2027-01-02 focused workflow pass

Two workflow repairs following MindMeister and React Flow relationship editing: choose a new parent for a branch, rejecting cycles rather than silently reassigning hierarchy; deleting the final saved map creates a usable fresh project ID so subsequent edits persist rather than vanish. Direct form validation prevents asynchronous state-updater exceptions. Existing React Flow integration retained; no dependencies or copied code. Tests cover reparenting, cycles and branch removal, plus reload of newly created replacement map.

Reference coverage reused from the dated preceding reviews; no upstream source newly adopted or independent competitor parity asserted. Verification: jan2StudioModel.test.ts and/or e2e/jan2-studios.spec.ts; integrated and production verification pending. No quality score or maturity promotion.
