---
tool: exam-countdown
name: "Exam Countdown"
classification: utility
subject: "Study & Teaching"
route: /utilities/exam-countdown
priority: high
review_status: reviewed
last_substantive_review: 2026-12-07
---

# Exam Countdown

## External references

- [MDN: `<input type="datetime-local">`](https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/datetime-local) — Native local date/time input semantics and browser behavior.

- [Exam Countdown Lite](https://play.google.com/store/apps/details?id=uk.co.beyondlearning.examcountdown) (competitive, 2026-12-27): developer listing describes exam countdowns and planning; prioritize compact remaining-time display and persistent exam names.
- [MyStudyLife student planner](https://mystudylife.com/tour/) (workflow, 2026-12-27): documents school schedules, exam calendar, and reminders; associate deadline context and sort upcoming exams by date.
- [Power Planner](https://web.api.powerplanner.net/) (competitive/workflow, 2026-12-27): combines school schedule, exams and homework; provide an upcoming-exam view and preserve simple local planning instead of assuming synchronized accounts.

First-party public documentation reviewed 2026-12-27; reference only. No authenticated workflow, independent product tests, source reuse, or licensing clearance inferred.

## Existing capability audit

- Pomodoro includes a duration countdown, but does not track calendar events.
- No existing utility tracks multiple named exam dates.
- The utility registry, shared standalone page, Quick Tools popup, existing design tokens, and browser storage are reused; no date library is installed or necessary.

## Product scope

Store several named exam dates locally, sort them by date, show days/hours/minutes remaining, and clearly mark dates that have passed. The countdown refreshes every minute while open. Calendar notifications and course/calendar synchronization are not implied.

## Acceptance evidence

- Deterministic tests for valid and invalid entries, date ordering, remaining time, past dates, and removal.
- Playwright direct-route and Quick Tools discovery, persistence, responsive desktop/mobile layout, light/dark themes, and screenshot review.

## Improvement history

Implemented and reviewed on 2026-12-07. Three deterministic model tests pass. Playwright passed on desktop and mobile through the direct route and Quick Tools, covering empty state, adding and ordering multiple exams, countdown values, reload persistence, and popup viewport bounds. Rendered screenshots were inspected in light and dark themes at 1280px and 412px widths. The metadata parity check confirms 67 registered tools. Repository typecheck remains blocked by two unrelated errors in lecture narration components.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add an upcoming-exams timeline with visual urgency indicators and countdown progress. 2026-12-08 — Added an urgency-aware timeline and computed urgency classes on exam cards. Deterministic `getExamUrgency` tests pass for soon/day-week/later/past/invalid cases; app TypeScript passes. Rendered-route 200 check passes on localhost, but visual inspection remains pending until browser access is stable.

## 2026-12-21 local time entry

The earliest permitted date now uses local wall-clock time rather than UTC, so an upcoming exam can be added in time zones west of UTC. The saved timestamp is still absolute. No dependency or persistence change. The browser regression saves a 9 a.m. exam in Los Angeles and verifies its UTC timestamp. The existing multi-date browser test now uses dates relative to execution so its order and persistence assertions do not expire. [HTML input specification](https://html.spec.whatwg.org/multipage/input.html#local-date-and-time-state-(type=datetime-local)) and the MDN reference above describe the native control semantics.

## 2026-12-25 reference-backed workflow refinement

- **Product references (documentation reviewed):** [Google Calendar event editing](https://support.google.com/calendar/answer/72143/) describes updating an existing event; [Google Calendar Schedule view](https://support.google.com/calendar/answer/6110849/?co=GENIE.Platform%3DiOS) presents forthcoming events; [myHomework effective use](https://myhomeworkapp.com/help/effective-use) recommends planning around imminent exams. References are product workflow evidence, not hands-on comparative inspection. MDN above remains the input specification reference.
- **Two gaps closed in the candidate:** an existing exam could only be deleted/re-created, and passed dates displaced genuinely upcoming dates from the five-row timeline. The inline editor now changes name/date while preserving identity, original creation timestamp and the separate add draft; the agenda derives the five nearest future dates before slicing. Passed exam records remain visible and editable.
- **Acceptance:** deterministic update/sort/invalid input and future-agenda model cases; production-minified component browser tests in Desktop Chrome and Pixel 7 reschedule a date in Los Angeles, preserve the existing ID and unsaved add draft, ignore six expired dates in the agenda, verify a single persisted record after reload, and check viewport fit. New route test: `e2e/dec25-study-parity.spec.ts`. Full hosted CI, actual Pages replay, and comparative reference UI inspection remain pending.
- Existing local date model and native inputs were reused; no third-party code, assets or dependency adopted, no quality score changed. Calendar synchronization and reminders remain outside this slice.


## 2026-12-28 scoped workflow refinement

Existing Google Calendar/MyStudyLife documented planning workflows remain relevant. Added undo for the most recently deleted exam, restoring original identifier/date and preserving other records; no notifications or new dependency. Existing date model reused. Route test exercises delete, undo, reload and original local wall-clock date; production verification pending.
