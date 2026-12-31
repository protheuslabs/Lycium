---
tool: meeting-planner
name: "Meeting Planner"
classification: utility
subject: "Study & Teaching"
route: /utilities/meeting-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-31
---

# Meeting Planner

## 2026-12-16 utility follow-up

Inline agenda editing updates topic and duration. Persistence waits for initial load.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.

## External references

- [SessionLab time calculation](https://help.sessionlab.com/en/articles/4473024-time-calculation-locking-blocks-and-resolving-timing-issues-in-your-session) (workflow reference): agenda timing changes propagate through the schedule. Lycium now optionally anchors the agenda to a start clock and calculates interval endpoints, including a day offset after midnight.
- [MeetingKing meeting minutes](https://meetingking.com/writing-meeting-minutes/) (workflow reference): follow-up actions specify their task, responsible person and due date. Lycium now has a local editable completion checklist with these fields and includes it in the existing Markdown export.
- [OpenProject meeting agenda](https://www.openproject.org/docs/user-guide/meetings/meeting-features/meeting-agenda/) (secondary open-source product): agenda durations and follow-up work packages are documented.
- Documentation reviewed only, not authenticated product interaction. No meeting invites, cross-device sync or shared work-package infrastructure added.

## Open-source implementations

- Reference only: [OpenProject agenda model](https://github.com/opf/openproject/blob/ba46bbfdb957c33b592a2d25c89e7f7069e0d058/modules/meeting/app/models/meeting_agenda_item.rb) at ba46bbf (2026-12-25 review, [GPL-3.0](https://github.com/opf/openproject/blob/ba46bbfdb957c33b592a2d25c89e7f7069e0d058/LICENSE)). It uses a server-side Rails meeting database with user assignment and work-package relations; incompatible with the local, static-export planner without infrastructure. Kept the existing agenda data and added a bounded local model. No upstream source/dependencies adopted; upstream security, test and dependency licensing not audited because reuse rejected.

## 2026-12-25 scoped acceptance

Clock interval calculation and a complete local follow-up lifecycle (add, edit, complete, reload, export) are separate workflows. Existing notes and reorder behavior preserved. The five new model cases across Meeting Planner and KPI Dashboard passed; the two meeting workflows passed in both clean desktop and Pixel 7 Chromium production-mode component fixtures using actual UI, persistence and download. Native Next.js route, Quick Tools and deployment remain to be verified by normal gates. Next: compare Quick Tools compact layout and keyboard action editing against native routes before considering a broader meeting workspace.

## 2026-12-28 persistence of meeting title

Clearing the meeting title intentionally previously restored the starter title on reload (truthiness check). Treat a saved string, including empty text, as the user's actual draft; retain original default only if no title was saved. Existing SessionLab/MeetingKing/OpenProject workflow references suffice. Route regression in `e2e/dec28-life.spec.ts` covers saved clear and reload. No implementation adoption or score change. Next: compare action item organization.

## 2026-12-31 Find and recover meeting follow-up actions

Existing MeetingKing action-item and SessionLab schedule references and pinned OpenProject agenda model suffice. OpenProject server/Rails work packages remain reference-only (GPL-3.0); no upstream code/dependency adoption. Combined open/completed status and task/owner text filters make action follow-up navigable without changing the full Markdown export or completion count. Undo accidental action deletion restores identity, position, task/owner/due fields, completion, and later additions. Reuse internal localListUndo. Next: multi-meeting history and reminders remain outside current scope.

Verification: source inspection and focused internal model regressions in `apps/lycium-web/src/components/Utilities/dec31LifeModel.test.ts` and `localListUndo.test.ts` (7 tests passing locally in the combined slice). Dedicated direct-route acceptance in `apps/lycium-web/e2e/dec31-life.spec.ts`; combined desktop/mobile browser checks and deployment verification pending. No maturity promotion or production claim.
