# Study Productivity Expansion Checklist

This is the persistent implementation tracker for the Study Productivity Expansion Initiative. Existing utilities are reused and extended; no duplicate utility is to be registered. Items are checked only after deterministic tests, registry/direct-route checks where applicable, and rendered desktop/mobile review.

## Existing capabilities audit

- [x] GPA, weighted grade, and final exam grade calculators exist.
- [x] Word/character counter and reading/speaking time estimator exist.
- [x] Citation formatter, LaTeX editor, symbol picker, and random picker exist.
- [x] Flashcards include spaced repetition; lesson-specific notes exist.
- [x] Pomodoro is already registered as one utility and was expanded with break modes, cycles, themes, tasks, and basic stats.
- [x] Pomodoro persistent shared state, session history, daily goal, completion sounds/notifications, automatic cycling preferences, Flowmodoro/stopwatch/countdown, themes, and fullscreen are implemented; compact and standalone views use the same utility component.

## Priority 1 — Pomodoro focus application

- [x] Audit and reuse existing utility registry, Quick Tools, route shell, browser storage, and accessible control styles.
- [x] Create a shared browser-local timestamp state model for timer configuration, active phase, remaining time, tasks, sessions, goals, and preferences.
- [x] Persist timer state across refreshes and share it between Quick Tools and standalone route; listen for cross-tab storage updates.
- [x] Add Flowmodoro, stopwatch, countdown, cycle length, auto-cycle, sound, notification, and daily-goal options.
- [x] Keep one Pomodoro product exposed from the existing Quick Tools and standalone registry entry.
- [x] Add session history and deterministic daily-focus calculations.
- [x] Add immersive fullscreen and theme options; no decorative motion is used.
- [x] Add deterministic route and Quick Tools interaction coverage, including persisted timer state, timer modes, themes, and popup viewport bounds.
- [x] Inspect rendered desktop/mobile, light/dark, popup and standalone modes; Playwright screenshots were reviewed at desktop and mobile viewports.

## Priority 2 — Study Radio

- [x] Verify current provider embed documentation and shortlist alternatives.
- [x] Implement the official DataMind FM iframe and postMessage controls with exact-origin and frame-source checks, attribution, play/stop, mute/volume, and now-playing state.
- [x] Confirm browser playback starts after a user gesture and provider volume/mute/stop controls work; the browser reports the stream live with current track information.
- [x] Keep provider iframe mounted in the persistent app layout and expose it from the Quick Tools/standalone utility.
- [x] Add optional lecture-narration pause coordination; radio mutes during Lycium narration and restores only when it had been playing unmuted.
- [x] Add deterministic tests for provider origin/source validation, malformed and unrelated messages, volume bounds, and offline now-playing state.
- [x] Complete rendered desktop/mobile review and live playback/control check. Chrome showed DataMind FM in its live state with track information; Lycium's player dock was visually reviewed on desktop and tested on desktop/mobile.

Study Radio verification (2026-12-07): Chrome showed the DataMind stream connect and report “LIVE” with a current track. Provider and Lycium controls changed play/stop, volume, and mute state. Lycium's dock remained mounted during internal navigation. Desktop and mobile integration tests cover volume, narration mute/restore, preserving a user-muted state, and dock closure. A fast narration/mute race found by the test was fixed by applying explicit mute and volume commands to the shared state immediately. Codec/bitrate are not published by the provider, and acoustic quality was not independently assessed.

Provider research (2026-12-07): [DataMind FM's official embed documentation](https://datamind.fm/embed/) says its player is free to embed, every variant retains a “Powered by DataMind FM” link, and the embed origin is `https://embed.datamind.fm`. Its documented `postMessage` API supports play, stop, mute/unmute, volume, and state/now-playing events; it asks embedders to validate both origin and frame source. The provider says the plain audio stream can continue with the screen locked and its player uses no cookies, while cookieless analytics include the embedding hostname. Autoplay requires a user gesture in normal browser conditions. The documentation reviewed does not state a bitrate/codec, so audio quality must be assessed by listening and checking browser media behavior before release.

Lofi Cafe's [official embed instructions](https://loficafe.net/embed/studying) provide an iframe for its Studying station with a play button, volume control, and a link to the Lofi Cafe app. Its site says embeds are supported and listeners choose when to play; it describes the Sleeping station as low-bitrate but gives no codec or bitrate figure. DataMind FM is used initially because its official embed API supports external play/stop, mute, volume, and now-playing updates. [`btahir/open-lofi`](https://github.com/btahir/open-lofi) publishes creator-donated tracks under CC0 1.0 with no attribution requirement and a machine-readable manifest; it is a permissively licensed fallback library, not a radio service or hosted playback API. The “Open Lo-fi” audio plugin is a separate GPL software product and is not the music catalog.

## Priority 3 — Ambient Sound Mixer

- [x] Use local Web Audio synthesis with distinct white, pink, and brown noise generation and separate buffers for each active layer; no audio is downloaded or streamed.
- [x] Provide independent source volume, combinations, saved browser-local presets, and stop-all.
- [x] Preserve playback across internal navigation through one persistent host; keep ambient and radio state separate.
- [x] Add rendered desktop/mobile review in dark and light themes; deterministic tests cover noise generation, volume state, presets, and stop-all.
- [ ] Listen to the synthesized layers and assess their perceptual quality; browser tests verify state and rendering but cannot establish whether the textures sound convincing.

## Active backlog batch — Task Manager

- [x] Audit registry and current task-related functionality: no general manager exists; Pomodoro's built-in task list is session-scoped.
- [x] Audit dependencies: no existing task-board/planner package is installed; use the shared utility route and browser-local storage.
- [x] Implement one manager for user-created lists, to-do tasks, checklists, priorities, due dates, and List/Eisenhower views.
- [x] Verify model behavior, registry/direct route, Quick Tools discovery, persistence, desktop/mobile, themes, accessibility, and rendered screenshots.

Task Manager verification (2026-12-07): model tests (4) pass; TypeScript, metadata parity (66 registered tools), and diff checks pass; Playwright desktop/mobile (2) pass through direct route and Quick Tools, including list/task/checklist creation, all persisted on reload, Eisenhower placement, viewport bounds, no horizontal overflow, and light/dark theme screenshots. Captures: `apps/lycium-web/test-results/task-manager-{matrix,quick-tools,light}-{1280,412}.png`.

## Active backlog batch — Exam Countdown

- [x] Audit existing date/countdown utilities and shared registry/storage patterns; only duration-based Pomodoro countdown exists.
- [x] Implement multiple named exam countdowns with date/time, local persistence, and clear past/invalid/empty states.
- [x] Verify model, registry, direct route, Quick Tools discovery, desktop/mobile, both themes, persistence, and rendered views.

Exam Countdown verification (2026-12-07): deterministic model tests (3) pass; Playwright desktop/mobile (2) pass for empty state, adding and sorting multiple exams, countdown display, reload persistence, Quick Tools discovery and viewport bounds, and light/dark screenshots. The full TypeScript check reports two unrelated existing lecture narration errors in `CourseSlideshowBlock.tsx` and `LectureNarrationControls.tsx`; no errors point to the Exam Countdown changes. Metadata parity verifies 67 registered tools.

## Active backlog batch — Timeboxing Planner

- [x] Audit existing calendar, schedule, and time-blocking capabilities; none exist in the web utility registry.
- [x] Implement a browser-local daily schedule with editable time blocks, overlap prevention, completion state, and persistence.
- [x] Verify model, registry, direct route, Quick Tools, desktop/mobile, themes, persistence, and rendered UI.

Timeboxing Planner verification (2026-12-07): three deterministic model tests pass; Playwright desktop/mobile (2) pass for block creation, overlap rejection, completion, selected-day and block persistence, Quick Tools, and desktop/mobile light/dark screenshots. Full TypeScript check currently reports errors in unrelated lecture narration and embedded application files; no diagnostics point to the Timeboxing Planner changes. Those unrelated worktree files remain unstaged.

## Active backlog batch — Habit Tracker

- [x] Audit habit and goal tracking: Pomodoro already calculates logged focus minutes against a daily study goal; no habit recurrence/logging exists.
- [x] Implement browser-local daily habits, per-date check-ins, and streak/history summaries.
- [x] Verify deterministic streak/date logic, registry, direct route, Quick Tools, desktop/mobile, themes, persistence, and rendered UI.
- [x] Reuse Pomodoro's existing session-based daily focus goal rather than registering a duplicate focus-goal calculator.

Habit Tracker verification (2026-12-07): four deterministic model tests pass; Playwright desktop/mobile (2) pass for habit creation, date check-in/undo, streak and weekly totals, reload persistence, Quick Tools, and responsive layout. Screenshots reviewed in light/dark at desktop and mobile sizes. Pomodoro remains the single source for session-based daily focus goals.

## Active backlog batch — Goal Tracker

- [x] Audit Task Manager and Pomodoro: tasks already provide actions; Pomodoro provides session-based daily focus-minute goals; no general measurable-goal progress tracker exists.
- [x] Implement browser-local measurable goals with units, target/current progress, optional deadline, and completion state.
- [x] Verify model, registry, direct route, Quick Tools, persistence, desktop/mobile, themes, and rendered UI.
- [x] Keep Pomodoro as the sole study-time goal counter and Task Manager as the action/checklist home.

Goal Tracker verification (2026-12-07): three deterministic model tests pass; Playwright desktop/mobile (2) pass for goal creation, progress updates/completion, reload persistence, Quick Tools discovery and bounds, and responsive rendering. Light/dark desktop/mobile screenshots reviewed. Pomodoro remains the focus-minute tracker; Task Manager remains the action/checklist tool.

## Active backlog batch — Academic Planner

- [x] Audit existing Task Manager, Exam Countdown, and Timeboxing Planner; keep their checklist, countdown, and daily-block workflows distinct.
- [x] Implement a browser-local semester calendar for classes, deadlines, and study sessions with timed or all-day events.
- [x] Verify model, direct route, Quick Tools, persistence, desktop/mobile, themes, and rendered UI.

Academic Planner verification (2026-12-07): four deterministic model tests pass; Playwright passed desktop/mobile for calendar navigation, timed class creation, event and semester persistence, selected-date persistence, Quick Tools discovery, viewport overflow, and light/dark rendering. Desktop and mobile screenshots were reviewed. Metadata parity verifies 71 registered tools.

## Active backlog batch — Task Manager Kanban view

- [x] Reuse Task Manager and its task records; do not register a competing board utility.
- [x] Add To do, In progress, and Done stages with accessible stage selection and migration of older open/done records.
- [x] Verify model, direct route, Quick Tools, persistence, desktop/mobile, themes, and rendered UI.

Task Manager Kanban verification (2026-12-07): five deterministic model tests pass; Playwright passed four desktop/mobile cases for board selection, legacy migration, stage changes and persistence, Quick Tools, viewport fit, and light/dark rendering. Screenshots were reviewed at desktop and mobile widths. Metadata parity verifies 71 registered tools.

## Active backlog batch — Notebook integrated with lesson notes

- [x] Audit existing lesson-note storage and reuse its course/section keys rather than creating a second note database.
- [x] Add a local Notebook for existing lesson notes and personal notes, with Markdown, Cornell, outline, active recall, and Feynman formats.
- [x] Verify Course Reader integration, direct route, Quick Tools, format and note persistence, desktop/mobile, light/dark, and rendered UI.

Notebook verification (2026-12-07): eight focused utility/storage model tests pass; Playwright passed four desktop/mobile cases covering Course Reader note title metadata, shared note edits, personal-note creation, format and selected-note persistence, Quick Tools, responsive layout, and light/dark themes. Screenshots were reviewed at desktop/mobile widths. TypeScript, metadata parity (72 registered tools), and `git diff --check` pass.

## Active backlog batch — Reference Manager

- [x] Audit existing citation formatting and available reference libraries; reuse `formatCitation` and existing browser-local storage conventions.
- [x] Implement saved source records with tags and reading notes, search/edit/delete, and APA/MLA/Chicago output from Citation Formatter.
- [x] Verify direct route, Quick Tools, model behavior, persistence, desktop/mobile, themes, and rendered UI.

Reference Manager verification (2026-12-07): three deterministic manager model tests and six existing citation formatter tests pass. Playwright passed desktop/mobile for add/edit/search/delete, APA/MLA output, clipboard copy, reload persistence, Quick Tools, responsive layout, and light/dark themes. Screenshots were inspected at desktop/mobile widths. TypeScript, metadata parity (73 registered tools), and `git diff --check` pass.

## Active backlog batch — Text-to-Speech Reader

- [x] Audit browser speech use in Flashcards and Lecture Player; use native `speechSynthesis` without adding a separate service or replacing lecture playback.
- [x] Implement a standalone paste-and-listen reader with available voice selection, adjustable rate, play/pause/resume/stop, word/time estimates, and browser-local settings.
- [x] Verify API control flow, direct route, Quick Tools, persistence, desktop/mobile, themes, and rendered UI.

Text-to-Speech Reader verification (2026-12-07): three deterministic model tests pass; Playwright passed desktop/mobile for speech request text, pause/resume/stop, saved text/rate, Quick Tools, responsive layout, and light/dark rendering. Reviewed desktop/mobile screenshots in both themes. TypeScript and metadata parity (74 registered tools) pass. Speech API is mocked in deterministic browser tests; audible output and voice quality depend on the user's browser/device.

## Active backlog batch — Neural Text-to-Speech Studio

- [x] Replace the primary browser-only speech path with the shared Kokoro service while retaining browser speech, speed reading, and the reading ruler as secondary aids.
- [x] Add all registered Kokoro English voices, on-demand previews, distinct synthesis/playback speed, explicit backend/precision choices, opt-in draft saving, chunk progress, sequential retry, and progressive playback.
- [x] Assemble a complete WAV from validated PCM sample payloads with one correct container header; do not concatenate complete WAV files.
- [x] Verify real Kokoro generation and Bella preview in Chrome on Apple Silicon/WebGPU; review actual desktop (1280px) and mobile (412px) dark-theme layouts.
- [x] Verify two-segment progressive readiness, sentence display, playback/pause, warm model reuse, and a downloaded multi-segment WAV container.
- [x] Run a cache-resistant 959-word/21-segment integrated generation fixture; verify WebGPU remained active, no fallback occurred, seek to 0:10, continuous timeline motion, and sentence display.
- [ ] Verify previews for multiple voices, downloaded-file playback, light theme and Quick Tools popup layouts.
- [ ] Verify seeking/rate controls, cancellation/retry, model unload, explicit WASM, and unsupported WebGPU errors.
- [ ] Compare identical multi-minute passages across isolated benchmark, TTS Studio, and Lecture Player, including generation RTF, queue wait, preparation time, UI responsiveness, and measurable memory.
- [ ] Record human voice-quality review and sustained-generation performance separately from automated test results.

Implementation status: UI and shared service integration are implemented. Typecheck, focused tests, tool metadata, production build, a 7:21 cache-resistant WebGPU generation run, a two-segment WAV export, and desktop/mobile dark-theme rendering pass. Build emits an upstream `kokoro-js` `import.meta` warning. Measurable memory, human voice-quality review, downloaded-file playback, light-theme/Quick Tools rendering, remaining settings/error coverage, and the Lecture Player comparison remain pending. No additional model, paid hosting, or centralized audio storage is introduced.

## Active backlog batch — Speed Reader and Reading Ruler

- [x] Extend the existing Text-to-Speech Reader instead of registering overlapping reader utilities.
- [x] Add timed one-word-at-a-time reading with adjustable 100–800 WPM speed and pause/resume/stop.
- [x] Add a movable, keyboard-accessible reading ruler across source text lines and persist the preference locally.
- [x] Verify deterministic text/rate/line models, desktop/mobile browser behavior, persistence, and rendered states.

Speed Reader and Reading Ruler verification (2026-12-07): three focused model tests pass; TypeScript and metadata parity (75 tools) pass. Desktop and mobile Playwright checks pass for timed word progression controls, pause/resume, line navigation, saved reader settings, and theme rendering. Rendered mobile screenshots were reviewed.

## Active backlog batch — Grade Tracker

- [x] Audit existing GPA, weighted grade, and final-exam calculators; reuse the existing `calculateGpa` model.
- [x] Implement a browser-local semester gradebook with editable courses, credits, letter grades, selectable grading scale, term GPA, and total credits.
- [x] Verify model behavior, direct route, Quick Tools, persistence, desktop/mobile, themes, and rendered UI.

Grade Tracker verification (2026-12-07): three deterministic model tests pass; TypeScript and metadata parity (75 registered tools) pass. Playwright desktop/mobile checks passed for credit-weighted term GPA, course grade edits, reload persistence, Quick Tools, and light/dark rendering. Desktop/mobile screenshots in both themes were reviewed.

## Active backlog batch — Mind Map and Concept Map

- [x] Audit Orvane graphing, Slideshow, dependencies, and maintained React diagram libraries; use React Flow for interactive node/edge behavior.
- [x] Implement one browser-local graph model with mind-map and concept-map layouts, editable ideas, labeled branch relationships, and cross-links.
- [x] Verify deterministic model behavior, direct route, Quick Tools, persistence, desktop/mobile, themes, and rendered UI.

Mind Map and Concept Map verification (2026-12-07): three deterministic model tests pass; TypeScript, metadata parity (76 registered tools), and diff checks pass. Four Chromium desktop/mobile route and Quick Tools checks pass, including browser persistence and labeled links. Desktop dark and mobile light screenshots were reviewed after correcting React Flow SVG sizing and theme tokens.

## Additional backlog

- [x] Exam Countdown (multiple persistent exam deadlines).
- [x] Timeboxing Planner (local daily time blocks).
- [x] Task Manager (to-do lists, checklists, priorities, due dates, and Eisenhower view).
- [x] Academic Planner (semester calendar, class schedule, and deadlines; daily timeboxing and task lists remain integrated links to existing utilities).
- [x] Habit Tracker (daily check-ins and streaks).
- [x] Study-time goals (existing Pomodoro daily goal, measured from focus session history).
- [x] Goal Tracker (measurable outcomes with progress and optional deadlines).
- [x] Kanban Board (integrated into Task Manager as a third task view).
- [x] Notebook integrated with existing lesson notes (Cornell, Markdown, outline, active recall, and Feynman modes).
- [x] Speed Reader and Reading Ruler integrated with Text-to-Speech Reader.
- [x] Text-to-Speech Reader using browser speech voices; lecture playback stays in the unified Lecture Player.
- [x] Reference Manager reusing Citation Formatter models.
- [x] Reading Progress Tracker integrated into Library, reusing saved reader positions.
- [x] Mind Map and Concept Map using one shared mapping implementation.
- [x] Memorization Trainer through existing Flashcards and FSRS spaced review.
- [x] Vocabulary entry preset within Flashcards for term/definition authoring, retaining the existing card storage and review model.
- [x] Grade Tracker reusing current grade calculation models.
- [x] Degree Planner and Study Workload Calculator integrated into Academic Planner, with local degree credit requirements and weekly class/study estimates derived from scheduled events.

## Delivery batches

## Completed backlog batch — Library Reading Progress

- [x] Audit existing Library position, bookmark, and reader resume state; the browser already stores per-edition section/page and presentation mode.
- [x] Surface saved positions as a Library “Continue reading” shelf with progress estimates and last-read timestamps, reusing that local state.
- [x] Verify deterministic progress calculations, direct Library route, storage restore, resume action, desktop/mobile, and rendered UI.

Library Reading Progress verification (2026-12-07): three deterministic model tests pass; TypeScript passes. Desktop and mobile Chromium checks confirm saved section restore, estimated completion, last-read date, and resume behavior in dark and light themes. Desktop captures reviewed at 1280px; mobile captures reviewed at 412px.

- [x] Batch 1: complete and verify Pomodoro on Quick Tools/mobile/light and dark themes.
- [x] Batch 2: verify live Study Radio playback controls and narration mute coordination.
- [x] Batch 3: refine and visually verify generated ambient sound mix/presets.
- [x] Batch 4: implement and verify Task Manager on direct route and Quick Tools, desktop/mobile, and light/dark themes.
- [x] Batch 5: implement and verify Exam Countdown on direct route and Quick Tools, desktop/mobile, and light/dark themes.
- [x] Batch 6: implement and verify Timeboxing Planner on direct route and Quick Tools, desktop/mobile, and light/dark themes.
- [x] Batch 7: implement and verify Habit Tracker without duplicating Pomodoro's study-time goal.
- [x] Batch 8: implement and verify Goal Tracker for measurable outcomes while retaining existing Pomodoro and Task Manager responsibilities.
- [x] Batch 9: implement and verify Academic Planner calendar with semester dates, class schedule, deadlines, and study events.
- [x] Batch 10: extend Task Manager with accessible Kanban stages while preserving existing task data and views.
- [x] Batch 11: integrate a local Notebook with the Course Reader's existing lesson-note storage.
- [x] Batch 12: add a local Reference Manager that calls the existing Citation Formatter model.
- [x] Batch 13: add a browser-native Text-to-Speech Reader without replacing lecture narration.
- [x] Batch 14: add and verify a Grade Tracker that reuses the GPA calculation model.
- [x] Batch 15: extend the existing reader with timed speed reading and an adjustable reading ruler.
- [x] Batch 16: implement and verify shared Mind Map and Concept Map editor using React Flow.
- [x] Batch 17: surface local Library reading progress and resume saved reading positions.
- [x] Batch 18: extend Flashcards with vocabulary-specific authoring prompts while reusing its existing spaced-review workflow.
- [x] Batch 19: add degree credit progress and scheduled weekly workload to Academic Planner.

Flashcards vocabulary batch verification (2026-12-07): vocabulary composer browser coverage verifies term/definition prompts and confirms saved cards remain compatible front/back records. Existing FSRS/reverse study remains the memorization workflow; no duplicate tool or data model was introduced.

Do not build a Study Desk dashboard until its underlying tools have proven independent value.
