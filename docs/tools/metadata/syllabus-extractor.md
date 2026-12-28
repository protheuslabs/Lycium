---
tool: syllabus-extractor
name: "Syllabus Schedule Extractor"
classification: utility
subject: "Study & Teaching"
route: /utilities/syllabus-extractor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Syllabus Schedule Extractor

## Purpose and users

Extracts dated exams, assignments, and percentage weights from pasted syllabus text, computes total grade weight, exports `.ics` calendar files, and saves milestones straight into Lycium's existing `Academic Planner` and `Exam Countdown` local stores.

## External references

- [Syllabus to Calendar](https://www.syllabustocalendar.com/) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Extract meeting, assignment, exam and grading dates and review before syncing; show editable uncertain results without automatic external sync.
- [Calendar Vision syllabus converter](https://calendarvision.app/tools/syllabus-to-calendar) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Extract exam dates and worksheets into downloadable ICS with optional sessions; provide review and selection before export, not a claim of PDF/AI parity.

- [RFC 5545: iCalendar Specification](https://datatracker.ietf.org/doc/html/rfc5545) — Standard `VCALENDAR`/`VEVENT` date-event export format.

## Verified baseline

- Implemented line parser and `.ics` builder in `apps/lycium-web/src/components/Utilities/syllabusExtractorModel.ts`.
- Wired direct push actions matching `lycium-academic-planner-v1` and `lycium-exam-countdowns-v1` in `apps/lycium-web/src/components/Utilities/SyllabusExtractorUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/syllabusExtractorModel.test.ts`

## Next review

Verify direct round-trip handoff in a live Chromium browser session with `AcademicPlanner` and `ExamCountdown`.

## 2026-12-15 scoped refinement

Added a manual milestone form for dates missed by extraction; manually added rows remain in the current schedule when pasted text or the default year changes. Parsed row edits and selection are retained when extraction recalculates against stable row identities. Added event/selection/weight summaries and responsive styling. Also corrected the assignment option to the model's supported `deadline` kind so it exports and hands off consistently.

Verification: targeted ESLint and `git diff --check` passed. Full typecheck and rendered browser review remain pending because local Next compilation stalled and the browser transport closed; no tests were run.


## 2026-12-17 portfolio consolidation

Existing PDF extraction and confirmed ICS export cover the requested workflow.

## 2026-12-28 improvement pass

Existing Syllabus to Calendar/Calendar Vision references and RFC 5545 support review-before-export. Source reproduced acceptance of cleared dates/title and invalid calendar artifacts (missing DTSTAMP, stripped punctuation). Block all three exports/handoffs for invalid selected rows; encode calendar text, include UTC DTSTAMP and course-scoped UID, final CRLF. Existing local parser and calendar writer retained; no dependencies. Tests: syllabusExtractorModel.test.ts and dec28-text.spec.ts. Next: verify duplicate imports and PDF line extraction; parity and mobile experience require independent assessment.
