# Tool Development and Distribution Initiative

Updated: 2026-12-08

This checklist tracks the continuing tool improvement and public distribution work. The earlier 50 utility expansion is complete; reuse the existing catalog rather than recreating tools. As of 2026-12-08 the registries contain 66 utilities and 11 Studios (77 total); registry counts are the source of truth.

## Audit baseline

## Active batch: first-cycle competitive refinements (97 items / 77 tools)

- [x] Store all 97 user-directed refinements in the existing metadata for the 77 registered tools; treat them as implementation commitments, not optional suggestions.
- [ ] Implement and verify all 97 refinements in coherent batches. Progress: 68/97 verified; 29 remain. Close each metadata item only after its existing behavior has been audited, the change is complete, and its meaningful acceptance evidence is recorded.
- [x] Batch 1: Pomodoro immersive focus, Ambient Mixer source tiles, and Timeboxing Planner interactive day timeline. Desktop/mobile Playwright passed (10/10); model/unit checks, TypeScript, metadata validation, and rendered review are recorded with this batch.
- [x] Batch 2: compound-interest growth comparison, break-even chart with calculated intersection, and half-life decay curve with solved point. Desktop/mobile Playwright passed (4/4); TypeScript and registry metadata validation passed. Charts use small shared accessible SVG output with no new dependency.
- [x] Batch 3: weighted-grade what-if projection, final-exam target table, and scientific-notation decimal-shift explanation. Desktop/mobile Playwright passed (4/4); TypeScript and registry metadata validation passed. Existing calculation models remain authoritative.
- [x] Batch 4: dilution volume comparison, molar-mass contribution breakdown, and Element Lookup to Atom Studio handoff. Desktop/mobile Playwright passed (2/2); TypeScript, metadata validation and rendered-route inspection passed.
- [x] Batch 5: reading-speed presets, keyword-frequency analysis, and persistent recent unit pairs. Desktop/mobile Playwright passed (4/4 across this batch’s focused suites); TypeScript passed, with metadata validation rerun after the updates.
- [x] Batch 6: descriptive-statistics box plot and correlation/regression scatter plot with fitted line. TypeScript and metadata checks pass. Browser-based desktop and 375px mobile review verified outlier updates, fitted regression, accessible chart descriptions, and no horizontal overflow. Playwright's separate headless runner remains blocked by sandbox port/process permissions.
- [x] Batch 7: target-margin pricing, purchasing-power comparison, and annualized ROI. Deterministic model suites passed (17/17); TypeScript passed. Browser review at desktop and 375px verified target price ($125 at $100 cost / 20%), rejection of 100% target margin, purchasing-power value and chart, annualized return, and no mobile horizontal overflow.
- [x] Batch 8: dynamic Ohm's law and voltage-divider circuit diagrams, plus directly clickable resistor color bands. Engineering model tests passed (10/10), TypeScript passed, and browser review covered live values/interactions and desktop/mobile viewport fit. Circuit SVG contrast was corrected during the rendered review.
- [x] Batch 9: equation-balancer atom conservation comparison, formula/mass-based molarity, and mole-mass dimensional-analysis chain. Chemistry model tests passed (12/12), TypeScript and metadata validation passed. Live desktop routes showed H2/O2 counts (2/1 before, 2/2 balanced), 29.22 g NaCl at 1 L as 0.50000 mol/L, and 18.015 g H2O as 1 mol; 375px review confirmed the conversion chain fits without horizontal overflow.
- [x] Batch 10: deterministic progressive hints, missed-concept review with exact-seed targeted retries, and a distinct problem “Your work” area. Six focused tests passed across hint/session logic, TypeScript and metadata validation passed. Live browser review revealed both staged hints, recorded a wrong equation selection, showed the missed concept at session end, and retried the same generated values; desktop/mobile renders were inspected and the 375px page had no horizontal overflow.
- [x] Batch 11: expanded Notebook into a full-width note workspace, added rich text editing with Markdown persistence (headings, lists, tables, checklists, quotations and editable MathLive inline equations), and added selection/manual flashcard creation that writes into the existing Flashcards library. TypeScript and metadata validation passed. Live browser review verified note and `$...$` equation round-trips, heading formatting, and the saved prompt/answer in the actual Flashcards study flow; desktop/mobile renders were reviewed. The added Playwright coverage could not run because the environment denied binding its web server to 127.0.0.1:5001 (EPERM); this is recorded as a runner limitation rather than a passing test.
- [x] Batch 12: added responsive Flashcards deck grid/list browsing with card and due counts plus direct Study/Edit actions; implemented typed-answer Learn mode with one targeted pass over missed cards; integrated opt-in, lazily generated Kokoro pronunciation with a bounded in-memory cache; and fixed the mobile Flashcards header title collision. All 577 web unit tests passed, as did TypeScript, 77-tool metadata parity, and `git diff --check`. Live desktop/mobile browser review verified browsing modes, typed feedback, missed-card retry, voice options without starting model inference, and the 390px header layout. Automated Playwright could not start its configured server (`listen EPERM` on `127.0.0.1:5001`); it is not counted as passing. No acoustic quality claim is made because this pass kept Kokoro lazy and did not generate or listen to audio.
- [x] Batch 13: added prior GPA/credit projection to GPA Calculator and named semester archiving, visible course history, and cumulative credit-weighted GPA to Grade Tracker. Fourteen focused model tests and all 580 web unit tests passed; TypeScript, metadata parity and `git diff --check` passed. Live browser review verified projection (3.533), archive and reload persistence, current term 4.00, cumulative 3.88, and the 390px Grade Tracker layout. Automated Playwright could not start its configured server (`listen EPERM` on `127.0.0.1:5001`); the new route assertions are recorded but are not counted as passing. Direct live theme review was dark only; institution-specific GPA policies and editing archived terms remain outside this pass.
- [x] Batch 14: upgraded Citation Formatter with book/journal/website source types and shared Citation.js/CSL formatting; added browser-local Reference Manager collections, bulk filing, DOI/ISBN metadata lookup with review-before-save, and APA/MLA/Chicago/BibTeX/RIS exports. All 587 web unit tests, TypeScript, tool metadata parity, and `git diff --check` passed. Live route review verified each formatter source type/style, local record/collection creation, bulk assignment, RIS export action, DOI lookup, ISBN lookup, and the corrected 1,162 px desktop workspace. Automated desktop/mobile Playwright was attempted but its configured server exited with code 254 before starting; mobile review remains pending. CSL and service limitations are recorded in both affected tool metadata files.

- [x] Batch 15: Exam Countdown urgency timeline, Goal Tracker milestones, Habit Tracker completion heatmap, and clearer Study Radio dock track metadata. Four focused model suites and all 173 Utilities unit tests pass; TypeScript and tool metadata parity pass. Local route checks return 200, but browser-render review was interrupted by localhost access limits, so desktop/mobile screenshots and interactive behavior verification remain pending for this batch.
- [x] Batch 16: Molecule Studio contextual selected-atom/bond editing (verified existing behavior), explicit-hydrogen skeletal display that preserves the underlying document, and an opt-in on-canvas validation overlay reusing `atomElectronStatus`. TypeScript, all 592 web unit tests, 77-tool metadata parity, and `git diff --check` passed. The focused Playwright coverage was added but could not start because the environment denied binding `127.0.0.1:5001` (`EPERM`), so it is recorded as a runner limitation rather than a passing test; rendered desktop/mobile and light/dark inspection remain pending for this batch.

- [ ] Keep actual reference access limitations and remaining capability gaps in the affected tool metadata. Do not claim competitive parity or maturity from visual work alone.
- [ ] After the 97-item refinement pass, complete the separately supplied Speech Studio application-workspace redesign.

- [x] Confirmed `UTILITY_REGISTRY` (66 utilities) and `STUDIO_REGISTRY` (10 Studios) are composed into the shared `TOOL_REGISTRY`.
- [x] Confirmed `/tools` is registry-backed and retains filtering and category discovery.
- [x] Found the sitemap listed only a small subset of tool routes; changed it to include every registered tool route.
- [x] Reviewed `docs/tool-development.md`, `docs/tool-backlog.md`, `docs/utility-implementation-checklist.md`, and `docs/study-productivity-expansion-checklist.md` to avoid duplicating prior work.
- [ ] Audit direct route, standalone, Quick Tools, and embedded behavior across all registered tools.
- [x] Establish registry-backed per-tool development metadata for every current tool, without adding it to the runtime bundle; improvement history fields are ready for substantive review entries.
- [x] Verify the static export contains all 10 Studio routes, all 55 utility routes, and the registered native embed routes; the hosted library asset verifier also passed.

## Active batch: Public Tools directory

- [x] Replace generic heading and preference-based four-item quick access with the requested student-focused launch section.
- [x] Add nine popular links using existing registry entries.
- [x] Keep search, filters, featured Studios, and full subject catalog available.
- [x] Generate sitemap entries from the complete shared tool registry.
- [x] Verify route count and sitemap uniqueness: 71 URLs, all unique, with registered Studio and utility routes present.
- [x] Inspect the rendered directory at desktop and mobile widths; the nine launch links, search, featured Studios, and full catalog remain visible and responsive.
- [x] Verify the public landing and no-account wording in both themes; confirm `/tools` and public tool routes load without authentication.
- [x] Add automated desktop and mobile checks for both themes; all four browser cases pass without horizontal overflow.
- [x] Re-run screenshot-led landing checks after catalog growth; four desktop/mobile light/dark cases pass and all nine direct launch links remain available.

## Reusable workflow

- [x] Add `skills/tool-improvement/SKILL.md` with proposal-only and implementation modes.
- [x] Validate skill metadata with the skill creator's `quick_validate.py`.
- [x] Apply the workflow to this requested directory improvement and registry/sitemap audit.
- [x] Create one metadata file per registry entry, a compact catalog index, and a checker that detects missing, stale, or orphaned metadata.
- [x] Add official reference starting points and clearly mark per-tool implementation audits/history as pending instead of inventing findings.
- [x] Establish the permanent M0–M5 competitive maturity standard in the development guide, skill, and existing per-tool metadata convention; require real implementation and rendered-UX evidence, with `unassessed` as the valid state for unaudited tools.

## Active batch: Speech Studio promotion and compact reader

- [x] Audit shared TTS service, current Kokoro implementation, registry/routes, Quick Tools and current product metadata; confirmed a single Kokoro inference path and no speech recognition implementation.
- [x] Promote existing TTS to the Studio registry and `/tools/speech`; maintain `/utilities/text-to-speech-reader` with a static-compatible legacy page.
- [x] Add a compact Speech Reader utility using the same shared service and existing voice preference; do not persist user script text.
- [x] Record Speech Studio scope, dated primary-source comparison matrix, M2 evidence, gaps, differentiation and advancement conditions in existing metadata.
- [x] Research the nine named open-source speech repositories at implementation-path level; distinguish application, dependency, model, voice and training licenses; resolve named consumer products against official sources and record uncertainty.
- [x] Add Supertonic 3 to the shared speech model evaluation queue beside Kokoro, Phonon, Pocket TTS and KittenTTS; do not add a second inference engine before the evaluation.
- [x] Verify registry metadata parity, typecheck, deterministic tests, and direct Studio, compact Reader, and legacy route coverage.
- [x] Inspect actual light-theme Studio and compact Reader renders at desktop and mobile widths; verify the legacy Studio URL and responsive layout.
- [ ] Verify static export, dark theme, keyboard and assistive technology, cancel/retry, voice persistence, and generated WAV playback in the promoted Studio and compact Reader.
- [ ] Human-review voice quality and pronunciation; measure warm/cold performance and peak memory; update assessment from observed evidence.
- [ ] Continue Batch B model evaluation only after Batch A acceptance gaps are resolved; preserve Kokoro voice quality.

## Ongoing competitive maturity passes

- [x] Identify core product references in `docs/tool-development.md` and establish per-tool evidence fields in the existing metadata convention.
- [ ] Review each listed core tool's actual functionality and rendered experience before assigning M0–M5; keep unreviewed tools unassessed.
- [ ] In each recurring pass, address a high-impact capability, workflow, usability, accessibility, output, performance, or reliability gap and state evidence required to advance maturity.
- [ ] Verify reference claims against current primary sources, with dated pricing/terms, licenses, and technical constraints.

## Reference-first design and educational workflow coverage

- [x] Establish reference-first visual/interaction review in the development guide, improvement skill, and existing metadata convention; require dated evidence, actual workflow inspection where accessible, and honest access limits.
- [x] Add an educational workflow gap register to the existing Mini-SaaS roadmap; record cross-tool/external workflows as validated findings or labeled hypotheses, with response type, dependencies, importance, competitive target, and next validation.
- [ ] Gather direct student/educator evidence for the four starter workflow hypotheses before promoting them into implementation commitments.
- [ ] Select recurring visual pilots from observed friction, inspect primary reference workflows, implement bounded changes, and verify resulting desktop/mobile/theme renders. Do not infer competitive maturity from layout changes.

## Active batch: Mini-SaaS Product Initiative roadmap

- [x] Audit the current 66 utility / 10 Studio registry, installed web dependencies, routes, and existing overlapping product workflows.
- [x] Preserve all 50 proposed product IDs and source proposals as individual structured specs under `docs/mini-saas/products/`.
- [x] Record current Lycium overlap and whether each proposal is a new product, existing-tool expansion, or shared-capability consumer.
- [x] Define SVC-01–SVC-10 capability states, prerequisites, and dependency-ordered initiatives in `docs/mini-saas-product-initiative.md`.
- [x] Establish the initial top-ten priority order and provisional difficulty/distribution assessments; label estimates as hypotheses.
- [x] Research current official references for representative P1 candidates and capture real free/paid restrictions; explicitly mark other reference candidates unverified.
- [x] Update `docs/tool-development.md`, `docs/tool-backlog.md`, and `skills/tool-improvement/SKILL.md` to point agents to the initiative and prevent duplicate implementation.
- [ ] Complete current official-reference, license, and cost review for each item before implementation; refresh time-sensitive limits when selecting work.
- [x] No production routes or paid/hosted services were added in this planning batch.

## Active batch: Software discovery and continuous improvement

- [x] Add a persistent nine-source registry spanning product discovery, competitive references, and implementation discovery; document its reliability limits and primary-source verification rules.
- [x] Extend the tool-improvement skill, development guide, and tool metadata convention to keep dated findings in current tool metadata and `TOOL-###` specifications.
- [x] Add a recurring improvement loop and bounded review cadence; make clear that discovered products are evaluated rather than automatically added.
- [x] Establish an initial three-context presentation pilot based on rendered review: compact Scientific Calculator, extended Task Manager, and Molecule Studio.
- [x] Inspect actual default-theme renders: Scientific Calculator popup at desktop/mobile, Task Manager at desktop/mobile, Molecule Studio at desktop/mobile. Desktop Task Manager uses the wider workspace and inline task form; mobile views remain within the viewport; Molecule Studio’s canvas no longer overlaps the element panel.
- [ ] Inspect the three pilots in the dark theme and record any contrast/layout regressions. The changed styles use existing Lycium tokens; rendered dark-theme verification remains open.
- [ ] Continue the prioritized metadata/reference audit across all 76 registered tools; do not infer that a populated metadata file is a substantive UX or license review.

Planning verification (2026-12-07): generated and checked one linked specification for each TOOL-001 through TOOL-050; all 50 IDs have references, dependencies, proposed experience/phases, acceptance direction, status, difficulty, blockers, and next tasks. Registry baseline is 66 utilities + 10 Studios. Research verified official pages for TTS (ElevenLabs), browser ASR feasibility (Transformers.js), captions (Submagic), voice enhancement (Adobe Podcast), background removal (Photoroom), screenshot/mockup (Shots), screen recording (Loom), PDF annotation (Smallpdf), and resume builders (Canva/Resume.io). Other competitors and product-specific model/library licenses remain explicitly unverified. No production product routes or paid services were added.

Speech Studio promotion verification (2026-12-08): `check:tool-metadata` verified 77 registered tools; web TypeScript, LOC guard, diff whitespace check, and the full app Vitest run passed (567 tests). Chrome rendered Speech Studio at `/Lycium/tools/speech`, compact Speech Reader at `/Lycium/utilities/speech-reader`, and the legacy `/Lycium/utilities/text-to-speech-reader` at 1440×900 and 390×844. These checks used the light theme. Static export, dark theme, accessibility interaction, generation/cancel/retry in the promoted routes, and listening remain open. Code-level source review and license qualifications are recorded in Speech Studio metadata; Supertonic is queued but not integrated.

Software discovery and layout pilot verification (2026-12-07): added DS-001–DS-009 and the primary-source evidence protocol. The running app was inspected at default theme, 1440×900 and 390×844. Calculator popup keys are shorter while retaining all controls; Task Manager uses available desktop width and stays stacked on mobile; Molecule Studio retains a full canvas and moves common elements below it without overlap on mobile. The full dark-theme visual review and catalog-wide hands-on implementation audit remain open. `pnpm check:tool-metadata` reports 76 registered tools; `@lycium/web typecheck` passed. The scorecard validator confirms 50 specs and 50 complete 1–5 rows.

## Remaining initiative tracks

- [ ] Tool audit and prioritized backlog, including maintained reference research for flagship tools.
- [x] Pomodoro: extract deterministic completion transitions and verify recorded sessions, cycle rollover, and automatic break/focus start.
- [x] Pomodoro: cover the current standalone and Quick Tools experiences at desktop/mobile sizes, exercise theme selection and stored timer state across reload, and inspect the rendered screenshots.
- [x] Study Radio: validate DataMind FM messages against exact origin and iframe source; test malformed/offline payloads and volume bounds.
- [x] Ambient Mixer: generate independent white/pink/brown noise buffers per source and verify presets, state, theme rendering, and desktop/mobile layouts.
- [ ] Complete the hands-on implementation audit for all 76 tools and replace review hypotheses with evidence-based histories and next steps.
- [x] Add a safe, explicit new-tab link from the Quick Tools utility view to its standalone route.
- [x] Consolidate Open in New Tab into a shared link used by all standalone utility pages, all ten Studios, and the Quick Tools utility view; embedded workspace headers opt out.
- [x] Verify the shared action in rendered Studio and utility pages and add desktop/mobile Playwright checks for destination, secure `rel`, and embedded absence.
- [x] Add the shared Lycium `TopBar` to all ten standalone Studio routes, while utility pages continue to use the same site topbar; keep workspace headers as the second row for return navigation, document controls, and tool actions.
- [ ] Complete the shared shell and tab identity audit, including tool switching, document-title updates, favicon behavior, and timestamp-based Pomodoro title behavior. Embedded content remains outside standalone chrome.
- [x] Verify all ten standalone Studio routes for one site topbar, one Quick Tools control, the Open in New Tab action, and no horizontal overflow on desktop and mobile; verify embedded Atom remains outside standalone chrome.
- [ ] Tool presentation contexts and agent-friendly operations where they improve real workflows.
- [ ] Public access, metadata, structured discovery, and search indexing for eligible tools.
- [ ] Privacy-conscious usage analysis and sharing workflows.
- [ ] Quality gates: meaningful deterministic checks and actual rendered review for each release batch.
- [ ] Slideshow follow-up: desktop live Atom embed did not expose its canvas in the browser test. Investigate the embedded application lifecycle and add a stable browser acceptance check.
- [ ] Commit coherent, verified batches and update this checklist with evidence.

## Delivery notes

| Date | Batch | Evidence / follow-up |
| --- | --- | --- |
| 2026-12-07 | Ambient Mixer audio and rendered review | Replaced one reused white-noise buffer with independently generated white, pink, and brown buffers mapped to each ambient layer. Added deterministic noise tests and desktop/mobile browser checks for independent levels, preset save/load, stop-all, viewport bounds, and light/dark rendering. Four model tests and two browser project cases passed; screenshots were inspected. Human listening review remains open. |
| 2026-12-07 | Pomodoro rendered route and Quick Tools review | Added current UI browser coverage for standalone modes, theme choice, local timer persistence across reload, and Quick Tools discovery/use. Desktop/mobile Chromium cases passed (4/4); popup is bounded within viewport width and height. Captured and inspected desktop/mobile standalone and popup screenshots in dark and light site themes. |
| 2026-12-07 | Study Radio message adapter | Extracted a pure DataMind FM message parser and covered exact origin/source validation, malformed/unrelated messages, volume clamping, and offline now-playing state. The Study Productivity checklist and per-tool metadata record the provider comparison and pending audible/device review. Three focused utility suites passed (13 tests) and TypeScript typecheck passed. |
| 2026-12-07 | Pomodoro phase completion model | Added a deterministic state transition for completed intervals, preserving the existing shared timer store and behavior. Focused store tests passed (7/7) and web TypeScript typecheck passed using installed local binaries. The `pnpm` wrapper attempted a dependency refresh and could not reach the npm registry; direct local binaries completed verification. |
| 2026-12-07 | Task Manager Kanban integration | Added To do, In progress, and Done stages to the existing Task Manager, with legacy task migration and backward-compatible completion state. Five model tests and four desktop/mobile Playwright cases passed, covering route and Quick Tools use, stage persistence, themes, view selection, and viewport fit. Reviewed desktop/mobile screenshots; registry metadata parity verifies all 71 registered tools. |
| 2026-12-07 | Notebook integrated with Course Reader notes | Added a local Notebook over existing course/section lesson-note keys, with title metadata, personal notes, and five writing formats. Eight focused utility/storage model tests and four desktop/mobile browser cases passed, including actual Course Reader-to-Notebook reuse, Quick Tools, persistence, and light/dark rendering. Reviewed desktop/mobile screenshots; TypeScript and metadata parity verify all 72 registered tools. |
| 2026-12-07 | Reference Manager | Audited course and Library reading progress to avoid duplicating their existing state; confirmed Citation Formatter has a reusable deterministic model but no saved library. Added a local searchable reference library with tags/notes, APA/MLA/Chicago formatting through `formatCitation`, and clipboard copy. Three manager tests, six existing formatter tests, and desktop/mobile browser coverage passed; inspected both themes at both viewport sizes. TypeScript and registry metadata parity (73 tools) pass. |
| 2026-12-07 | Text-to-Speech Reader | Reused native `speechSynthesis` for a standalone text reader with voice/rate selection and play/pause/resume/stop, leaving lecture narration in the unified Lecture Player. Two deterministic model tests and desktop/mobile browser checks passed for speech requests, persistence, Quick Tools, and responsive light/dark rendering; screenshots inspected. TypeScript and metadata parity (74 tools) pass. Browser speech is mocked in tests, so acoustic output and device voice quality remain unverified. |
| 2026-12-07 | Neural Text-to-Speech Studio | Integrated shared Kokoro generation, voice preview, backend/precision controls, sentence-aware chunks, progressive playback, and WAV assembly. Nine focused tests, typecheck, metadata coverage (76 tools), and production build pass; build retains an upstream `kokoro-js` `import.meta` warning. Chrome on Apple Silicon/WebGPU: 10.21 s cold load; initial 15.1 s sample generated in 5.87 s (RTF 0.390); Bella preview 7 s in 1.56 s (RTF 0.217); warm two-segment sample exported as valid 47.425 s / 4.55 MB 24 kHz mono float WAV. A cache-resistant 21-segment run produced 7:21 audio; sampled per-segment RTFs were 0.161–0.189 and WebGPU stayed active without fallback. Seek, continuous timeline movement, sentence display, playback/pause, download, and desktop/mobile dark layouts were observed. Voice-quality listening, measurable memory, downloaded-file playback, light theme/Quick Tools, full control/error matrix, WASM, and Lecture Player comparison remain pending. |
| 2026-12-07 | Grade Tracker | Added a browser-local semester gradebook that reuses `calculateGpa` for scale and credit weighting. Three model tests and two desktop/mobile browser cases passed for grade edits, term GPA, persistence, Quick Tools, and light/dark rendering. TypeScript, metadata parity (75 tools), and diff checks pass; screenshots were reviewed. |
| 2026-12-07 | Speed Reader and Reading Ruler | Extended the existing Text-to-Speech Reader with adjustable timed word presentation, pause/resume, and keyboard line navigation through a reading ruler. Three model tests and desktop/mobile Playwright cases pass; rendered mobile screenshots were reviewed. TypeScript and metadata parity (75 tools) pass. |
| 2026-12-07 | Public Tools directory and registry sitemap | TypeScript and `git diff --check` pass. Rendered desktop/mobile review completed. Sitemap generated 71 unique URLs. New-tab test passed; landing regression passed for desktop/mobile and both themes (4 cases). |
| 2026-12-07 | Study productivity backlog batches | Added and pushed Goal Tracker and Academic Planner. The planner test suite passed four deterministic model cases and desktop/mobile browser flows, including persistence, Quick Tools, and theme rendering. The public Tools landing regression passed all four desktop/mobile light/dark cases after catalog growth. |
| 2026-12-07 | Per-tool development metadata baseline | Added tool files and compact index under `docs/tools/metadata`; `pnpm check:tool-metadata` verifies registry parity. Official reference links and review hypotheses are recorded; individual code audits remain open. |
| 2026-12-07 | Static route/export audit | `NEXT_OUTPUT=export NEXT_PUBLIC_LYCIUM_BASE_PATH=/Lycium pnpm --filter @lycium/web build`, `pnpm verify:pages-export`, and `pnpm check:tool-metadata` pass; export verifier found all 10 Studios, 55 utilities, native embeds, and checksum-verified hosted library assets. |
| 2026-12-07 | Shared Open in New Tab action | Shared accessible component is used by utility pages, Quick Tools, and standalone Studio headers. Typecheck passed; 24 Playwright tests passed across desktop/mobile, including target, `rel`, canonical routes, and embedded Atom isolation. Local browser inspection confirmed the action renders in Atom Studio and Ohm’s Law Calculator. |
| 2026-12-07 | Standalone Studio application shell | Added the shared Lycium topbar to all 10 standalone Studios and avoided duplicate Quick Tools by keeping it in the site bar. Typecheck passed; all four desktop/mobile shell tests passed, covering all 10 routes, horizontal overflow, and embedded Atom isolation. Browser review confirmed correct desktop sizing. Existing Slideshow preview UUID hydration warnings were observed and remain in its audit backlog. |
| 2026-12-07 | Slideshow deterministic preview identities | Template and thumbnail previews now derive stable slide/object/instance/lineage/group IDs without changing saved documents. All 503 unit tests passed; typecheck passed; the new hydration regression passed on desktop and mobile. The broader 16-case Slideshow E2E run had 11 passes, 1 skip, and 4 failures in native Atom rendering, mobile PDF import, and mobile speaker-note interaction; those are tracked above. |
| 2026-12-07 | Mobile Slideshow canvas and script interactions | Text placement temporarily hides the floating mobile inspector and restores it for editing. The script status and ribbon controls render above the inspector; opening the script hides the inspector until it closes. Typecheck passed; mobile PDF import/draw/unlock and both mobile lecture-script cue/representation browser checks passed (3 tests). Desktop Atom embed rendering remains unresolved. |
