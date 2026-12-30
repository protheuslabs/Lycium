---
tool: idea-incubator
name: "Idea Incubator"
classification: utility
subject: "Study & Teaching"
route: /utilities/idea-incubator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Idea Incubator

## Purpose and users

Capture ideas, rank by impact relative to effort, and move them through exploration stages.

## 2026-12-15 scoped refinement

Added stage filters, per-stage counts, and a clear empty state; ideas remain ranked by impact/effort within the selected stage. Local persistence waits for hydration. Reworked the capture form, filter controls, and cards for responsive theme consistency.

Verification: targeted ESLint exited 0 with the existing local-storage hydration `setState` warning; whitespace check pending. No tests or rendered browser review were run.

## 2026-12-26 focused workflow refinement

- Competitive workflow: [Jira Product Discovery fields](https://support.atlassian.com/jira-product-discovery/docs/jira-product-discovery-fields-reference/) supports revisable rating criteria and evidence insights; [Productboard prioritization](https://www.productboard.com/product/prioritization/) emphasizes capturing context behind ideas. Lycium previously had immutable initial scores and no evidence notes.
- Implemented title/impact/effort edits preserving stage and ID; searchable, persistent optional notes store context behind the ranking. No external service, scoring algorithm change or collaboration claim.

Sources reviewed via first-party documentation; no direct competitor interface test or maturity promotion. Existing browser-local state pattern and native controls reused. Deterministic end-to-end coverage added in `e2e/dec26-planning-personal.spec.ts`; all five workflows plus populated-layout width checks passed in a minified component fixture on desktop Chromium and Pixel 7 (12 total checks). Screenshots inspected; minor control sizing/order refinements made and rerun passed. Full route, theme, embedding, CI, and live production verification remain pending integrated runner.

## External references

- [Jira Product Discovery fields](https://support.atlassian.com/jira-product-discovery/docs/jira-product-discovery-fields-reference/)
- [Productboard prioritization](https://www.productboard.com/product/prioritization/)

- [ProductPlan prioritization board](https://support.productplan.com/prioritizing-in-productplan-1) — competitive/workflow; Scores and ranks initiatives by weighted benefit and cost categories; expose score components and let users compare assumptions before promoting ideas.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## Open-Source Implementations

[Vikunja pinned revision](https://github.com/go-vikunja/vikunja/tree/daedde34a64eed55ca6a398bfd4bf0d7a34decbb), [actual AGPL-3.0 license](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/LICENSE), [task model](https://github.com/go-vikunja/vikunja/blob/daedde34a64eed55ca6a398bfd4bf0d7a34decbb/pkg/models/tasks.go), checked December 26. Reference only: task identity, completion and query concepts apply to the local checklist/planner; adopting the backend and its network services would be disproportionate and copyleft obligations would need review. No copied code, dependencies or upstream sync obligations.

## 2026-12-30 bounded workflow refinement

Jira Product Discovery and Productboard prioritization remain the applicable workflow references. Saving an edited idea previously left its ratings in the new-item capture form; completed saves reset the form to documented defaults. Creating an idea while a stage/search filter excludes Raw previously hid the saved item; new capture resets filters and reveals the actual saved record. Stage selection captures its explicit new value before the state updater runs. dec30-learning.spec.ts verifies default scoring, hidden-filter capture and stage preservation.

Existing documented references and internal implementations reviewed; no upstream source or dependency adopted. Candidate regression coverage added; integrated browser/production verification pending. No maturity or scores changed.
