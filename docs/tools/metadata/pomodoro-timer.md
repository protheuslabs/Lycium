---
tool: pomodoro-timer
name: "Pomodoro Timer"
classification: utility
subject: "Study & Teaching"
route: /utilities/pomodoro-timer
priority: flagship-candidate
review_status: reviewed
last_substantive_review: 2026-12-08
---

# Pomodoro Timer

## Purpose and users

Run configurable focus and break intervals for study sessions. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Flagship candidate. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Pomofocus](https://pomofocus.io/) — Study timer hierarchy, task estimates, interval settings, and compact controls; use the interface as reference only.
- [Flow timer docs](https://docs.flow.app/using-the-timer/) — Study visible focus/break phases and cycle progress; distinguish product behavior from browser capabilities.
- [Flocus](https://flocus.com/) — Study immersive focus scenes and customization; check accessible contrast and reduced-motion behavior in Lycium.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- The existing store and component already cover Pomodoro, Flowmodoro, stopwatch, countdown, configurable cycles, shared local timer state, tasks, session history, statistics, daily goal, sounds, notifications, and three themes.
- The standalone component previously requested fullscreen on the first `.pomodoro-app` in the document. It expanded the settings, task editor, and statistics together with the clock; this was confirmed in the local rendered route on 2026-12-08.
- The fullscreen action now targets its own component instance and switches to an immersive two-column focus layout with a large clock and current task; configuration and task-management detail are hidden while immersive.

## Candidate first-pass improvement

The first-cycle implementation candidate was verified in the route: fullscreen showed the complete timer workspace rather than a focused view. The immersive presentation addresses that gap while retaining settings and task management in the normal view.

## Review focus and constraints

- **Review focus:** Check anonymous first-use flow, clear defaults, persistence, mobile use, and accessible controls.
- **Correctness constraints:** Make scoring and timing assumptions explicit; grading scales and institutional policies vary.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`
- `apps/lycium-web/e2e/quick-tools.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

No per-tool history was reconstructed before this metadata baseline. Record only meaningful, verified improvements here; include date, problem, evidence/reference, verification, remaining limit, and next candidate.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add a distraction-free fullscreen focus mode with a large timer, current task and minimal controls. Reference: [Flocus focus timer](https://flocus.com/features/focus-timer), [Flocus Pomodoro timer](https://flocus.com/features/pomodoro-timer). Verified full viewport geometry, normal-layout restoration and Escape exit in desktop and mobile Playwright runs (4 Pomodoro cases across both projects); manually inspected the desktop immersive render.

## Design reference review — 2026-12-08

- Flocus's product pages describe custom focus modes and a visual focus environment. Its anonymous focus route was inspected, with onboarding limiting full workspace access. Lycium's change therefore implements the concrete fullscreen layout candidate, not an assumed feature-parity claim.
- Remaining acceptance: verify multiple simultaneous timer instances and fullscreen use from Quick Tools. The focused regression suite verifies Quick Tools discovery/usability separately; fullscreen behavior is verified on standalone route. This batch does not advance the tool's competitive maturity rating.


## 2026-12-17 portfolio consolidation

Existing timer supports configurable intervals, sounds, session history, Flowmodoro and stopwatch modes. The shared timer tests cover count-up behavior.

## 2026-12-25 reference-backed task credit

- [Pomofocus's first-party workflow](https://pomofocus.io/) documents selecting a task and estimated Pomodoros per task. Existing Flow/Flocus references remain in scope for focus phase and appearance; documentation was reviewed for task selection, not direct interaction in a signed-in product.
- **Gap:** the visible selected task was component-only state, reset after reload, and the shared completion function credited the first pending task rather than the selected task. Persisted selection in the existing timer store now drives the visible current task and completed session/progress attribution, falling back to the first pending task only when the selection no longer exists or is complete. Count-up history uses the same selector.
- **Acceptance:** deterministic task selection and completion model regression, plus production-minified component browser tests on Desktop Chrome and Pixel 7 pick the second task, reload, finish a timed session, and confirm the recorded title and credit. Route test `e2e/dec25-study-parity.spec.ts`; hosted CI and live replay pending.
- Retains existing timer, store, audio and storage primitives; no external code or dependencies adopted and no score changed. Task selection and attribution during mid-session task changes is still a user's explicit active selection, not a frozen-at-start log.

## 2026-12-31 focus-timer performance

Existing Pomofocus and Flow timer references emphasize reliable, uninterrupted background timing. Source audit showed every half-second completion check wrote unchanged timer state to localStorage and notified subscribers, even when idle, causing redundant storage events and unnecessary cross-tab contention. Skip identical-state updates while preserving writes for genuine changes and phase completions. Candidate acceptance: start and observe a clock tick without storage writes, then pause and confirm one additional state write. Existing timer model tests plus `e2e/dec31-focus.spec.ts`; hosted verification pending. Reuse existing timer scheduler and store, no upstream dependency/code adoption or maturity promotion. Remaining gap: independently benchmark resource consumption in long-running multiple-tab sessions.
