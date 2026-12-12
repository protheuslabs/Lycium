---
tool: syllabus-extractor
name: "Syllabus Schedule Extractor"
classification: utility
subject: "Study & Teaching"
route: /utilities/syllabus-extractor
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Syllabus Schedule Extractor

## Purpose and users

Extracts dated exams, assignments, and percentage weights from pasted syllabus text, computes total grade weight, exports `.ics` calendar files, and saves milestones straight into Lycium's existing `Academic Planner` and `Exam Countdown` local stores.

## External references

- [RFC 5545: iCalendar Specification](https://datatracker.ietf.org/doc/html/rfc5545) — Standard `VCALENDAR`/`VEVENT` date-event export format.

## Verified baseline

- Implemented line parser and `.ics` builder in `apps/lycium-web/src/components/Utilities/syllabusExtractorModel.ts`.
- Wired direct push actions matching `lycium-academic-planner-v1` and `lycium-exam-countdowns-v1` in `apps/lycium-web/src/components/Utilities/SyllabusExtractorUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/syllabusExtractorModel.test.ts`

## Next review

Verify direct round-trip handoff in a live Chromium browser session with `AcademicPlanner` and `ExamCountdown`.
