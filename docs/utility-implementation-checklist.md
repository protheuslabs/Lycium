# Utility implementation checklist

Tracks the [Utility Expansion Initiative](../tool-development.md). Items are checked after deterministic browser or domain workflow verification, registration/discovery, standalone route verification, and responsive browser review. Utilities remain compact, browser-local tools; they are not automatically embeddable course activities.

## Scoped refinement pass — 2026-12-15

- **Password Generator:** Added a strength summary panel and selectable batch sizes with local text export; capped batch generation and tested the model.
- **JSON Studio:** Added a responsive structure inspector with search and copyable RFC 6901 JSON Pointers; tested escaped keys, flattening and bounded search.
- **Regex Tester:** Improved match review and named capture group display, with copy-matches action; regression test covers named groups.
- **Barcode Generator:** Replaced decorative pseudo-bars with Code 39 start/data/stop patterns, supported-character validation and adjustable wide/narrow ratio; added model tests.

Focused verification: 13 model tests pass; `tsc --noEmit` passes. Targeted ESLint reports one pre-existing warning in Password Generator’s option-sync effect. Playwright tests were added, but the isolated Next dev server served Password Generator only after 4.2 minutes and browser navigation timed out; browser interaction and responsive visual review remain unverified.

## Scoped refinement pass — 2026-12-15 (continued)

- **Text Diff Checker:** Added two-sided line counts, line-numbered change rows and a copyable diff report.
- **Text Tools:** Added character/word/line counts, a separate output pane, natural numeric sorting, optional case-insensitive deduplication, line trimming and blank-line removal.

Focused model tests pass (6 tests); the full app typecheck passes. Playwright flows were added; browser route and responsive review remain pending because this worktree’s first route compile took several minutes and caused navigation timeouts.

## Scoped refinement pass — 2026-12-15 (continued 2)

- **Daily Journal:** Fixed saved-entry initialization so an empty mount cannot overwrite existing entries; date defaults use the local calendar. Added local save/error status, entry counts and JSON export.
- **Dice Simulator:** Added a clear total and individual roll tiles, plus recent roll and face-frequency summaries for the selected die.

Focused model tests cover both utilities. Typecheck, targeted browser flows and responsive visual review are pending for this batch.

## Scoped refinement pass — 2026-12-15 (continued 3)

- **Favicon Generator:** Added shape selection shared by PNG output, a browser-tab preview, and scalable SVG export.
- **File Checksum:** Added compact copyable digest rows, explicit local hashing status and a SHA-256 verification field. File input is bounded to 64 MiB to limit browser memory use.

Four model tests, targeted lint and the full app typecheck pass. Browser verification is pending.

## Scoped refinement pass — 2026-12-15 (continued 4)

- **Batch File Renamer:** Added safe filename-component cleanup and one-click ZIP export using existing `fflate`, with a 64 MiB browser-memory bound.
- **JSON Schema Validator:** Added nested, bounded validation for common schema keywords and visible warnings when unsupported validation keywords appear.

Five focused model tests pass. Typecheck, targeted lint and browser verification are pending.

## Scoped refinement pass — 2026-12-15 (continued 5)

- **Cron Expression Builder:** Added compact field editors/preset state, validation for numeric lists/ranges/steps, and upcoming local run times with standard restricted day-of-month/day-of-week semantics documented.

Three deterministic cron-model tests pass. Typecheck, targeted lint and browser verification are pending.

## Scoped refinement pass — 2026-12-15 (continued 6)

- **Responsive Design Previewer:** Added arbitrary bounded viewport sizes, local/external URL normalization, unsafe-scheme rejection, and an explicit reload/open action.
- **Image Metadata Viewer & Stripper:** Added decode/size/pixel limits, surfaced failures and status, a metadata-free preview, aspect ratio, copyable JSON metadata, and released blob URLs.

Five focused helper tests pass and targeted ESLint passes. A Playwright flow was added for custom viewport validation and image upload/export, but browser execution and full-project typechecking remain unverified in this environment.

## Mathematics

- [x] Fraction calculator — arithmetic, simplification, mixed numbers and decimal conversion.
- [x] Percentage calculator — percentage of a value, percentage change and reverse percentages.
- [x] Scientific notation converter — standard, scientific and engineering notation.
- [x] Significant figures calculator — counting, rounding and operation-specific precision rules.
- [x] Quadratic equation solver — real and complex roots with discriminant.
- [x] Simultaneous equation solver — small systems of linear equations.
- [x] Matrix calculator — arithmetic, determinant, transpose and inverse.
- [x] Vector calculator — magnitude, normalization, dot product, cross product and angle.
- [x] Descriptive statistics calculator — mean, median, mode, variance, standard deviation and quartiles.
- [x] Probability distribution calculator — common discrete and continuous distributions.

## Verified batches

- **Chemistry batch 1:** Molar mass calculator, mole-to-mass converter, molarity calculator, dilution calculator, and chemical equation balancer. Verified through deterministic domain tests, standalone routes, Quick Tools discovery/use, and desktop/mobile browser checks on 2026-12-07.
- **Mathematics batch 1:** Fraction calculator, percentage calculator, scientific notation converter, significant figures calculator, and quadratic equation solver. Verified through deterministic domain tests, direct routes, Quick Tools popup search/use, and desktop/mobile responsive browser checks on 2026-12-07.
- **Mathematics batch 2:** Simultaneous equation solver, matrix calculator, vector calculator, descriptive statistics calculator, and probability distribution calculator. Verified through deterministic domain tests, direct routes, Quick Tools discovery/use, validation flows, and desktop/mobile browser checks on 2026-12-07.
- **Chemistry batch 2:** Empirical formula calculator, ideal gas law calculator, pH calculator, half-life calculator, and physical constants reference. Verified through deterministic domain tests, direct routes, Quick Tools search/open, validation flows, and desktop/mobile browser checks on 2026-12-07.
- **Engineering batch 1:** Ohm’s law, resistor color code, series/parallel resistance, voltage divider, and electrical power. Verified through 10 deterministic domain tests, TypeScript, direct route calculations, and Chromium desktop/mobile responsive browser checks on 2026-12-07. Quick Tools popup behavior was not included because the public Tools directory exposes that launcher only to authenticated sessions.
- **Engineering Tools directory:** All five Engineering utilities are now discoverable from the public Tools directory and appear in the GitHub Pages static export with direct utility routes. Verified by the Pages export link verifier on 2026-12-07.
- **Engineering batch 2:** Constant-acceleration kinematics, torque, stress/strain, pipe Reynolds number, and integer base conversion. Verified through deterministic model tests, TypeScript, direct route calculations, and Chromium desktop/mobile browser checks on 2026-12-07. Desktop page layout was inspected visually.
- **Academic productivity batch 1:** GPA, weighted grade, final exam target, word/character count, and reading/speaking time. Verified through 8 deterministic model tests, TypeScript, result/error browser checks, and Chromium desktop/mobile responsive checks on 2026-12-07. GPA page layout was inspected visually.
- **Academic productivity batch 2:** Citation formatter, LaTeX equation editor, mathematical symbol picker, Pomodoro timer, and random picker. Verified through 6 deterministic model tests, TypeScript, citation and MathLive browser flows, symbol search/copy, timer controls, random selection, and Chromium desktop/mobile responsive checks on 2026-12-07. Symbol picker page was inspected visually. Citation output is a basic plain-text starting point and does not model every source type or institutional variation.

- **Business and finance batch 1:** Compound interest, fixed-rate loan amortization, break-even, margin/markup, and NPV. Verified with deterministic calculation tests, typechecking, result/interaction assertions, and Chromium desktop/mobile route checks on 2026-12-07. The compound-interest page was inspected visually. Assumptions are explicit: contributions occur at period end, unit economics remain constant, loans use monthly payments, and NPV cash-flow periods match the supplied discount rate.
- **Business, finance, and data batch 2:** ROI, inflation adjustment, CSV/JSON conversion, seeded sample datasets, and Pearson correlation/simple linear regression. Verified with deterministic model tests, typechecking, conversion and repeatability assertions, analysis output checks, and Chromium desktop/mobile route checks on 2026-12-07. The converter page was inspected visually. The regression utility reuses Lycium’s graph regression code; the converter supports ordinary CSV tables and arrays of consistently shaped JSON objects with local size limits.
- **Student & Gen Z utilities batch (zero new dependencies):** Hypothesis testing & confidence intervals, Regex tester & explainer, Boolean algebra & truth-table playground, Writing clarity check, Syllabus schedule extractor (with `.ics` + direct push to `AcademicPlanner`/`ExamCountdown`), Timezone overlap finder, Group expense splitter, Subscription & work-hours budget audit, Color palette & WCAG contrast studio, and Browser-local image crop & redactor. Verified on 2026-12-09 through focused deterministic domain unit tests, TypeScript, 87-tool metadata parity, LoC guard, and full app Vitest suite; live Chromium browser/responsive inspection remains pending.
- **PDF Organizer & QR Generator batch (Step 1 of shared primitive roadmap):** Added `SVC-06B` PDF mutation primitive (`pdfMutation.ts` with `pdf-lib`, separate from `pdfjs-dist` viewer) and `PDF Merger and Splitter` (`/utilities/pdf-organizer`), plus `QR Code and Card Generator` (`/utilities/qr-generator` using `uqr` + WCAG contrast warnings). Verified on 2026-12-09 with unit tests (`pdfMutation.test.ts`, `qrGeneratorModel.test.ts`), TypeScript, 89-tool metadata parity, LoC guard, and full app Vitest suite; live Chromium browser/responsive inspection remains pending.

## Chemistry and Physics

- [x] Molar mass calculator — formula parsing, elemental composition and molar mass.
- [x] Mole-to-mass converter — mass, moles and particle count.
- [x] Molarity calculator — concentration, solute quantity and solution volume.
- [x] Dilution calculator — C₁V₁ = C₂V₂.
- [x] Chemical equation balancer — integer stoichiometric coefficients and conservation validation.
- [x] Empirical formula calculator — elemental masses or percentages to simplest mole ratios, with transparent rounding assumptions.
- [x] Ideal gas law calculator — solve for pressure, volume, amount or temperature.
- [x] pH calculator — pH, pOH, hydrogen ion and hydroxide ion concentrations, with applicable assumptions stated.
- [x] Half-life calculator — initial quantity, remaining quantity, elapsed time and half-life.
- [x] Physical constants reference — searchable scientific constants, units and provenance.

## Engineering

- [x] Ohm's law calculator — voltage, current and resistance.
- [x] Resistor color code decoder — common four-, five- and six-band resistors.
- [x] Resistance calculator — series and parallel resistance.
- [x] Voltage divider calculator — output voltage and resistor relationships under stated circuit assumptions.
- [x] Electrical power calculator — power, current, voltage and resistance.
- [x] Kinematics calculator — constant-acceleration equations.
- [x] Torque calculator — force, lever arm and angle.
- [x] Stress and strain calculator — mechanical stress, strain and elastic modulus.
- [x] Reynolds number calculator — density, velocity, characteristic length and viscosity.
- [x] Number base converter — binary, octal, decimal and hexadecimal.

## Academic Productivity

- [x] GPA calculator — configurable grading scales and credit weighting.
- [x] Weighted grade calculator — assignments, categories and weights.
- [x] Final exam grade calculator — required score for a target course grade.
- [x] Word and character counter — words, characters, sentences and paragraphs.
- [x] Reading and speaking time estimator — configurable words-per-minute rates.
- [x] Citation formatter — common citation styles using user-supplied bibliographic metadata.
- [x] LaTeX equation editor — input, rendered preview and copyable expression.
- [x] Mathematical symbol picker — searchable mathematical, scientific and Greek symbols.
- [x] Pomodoro timer — configurable study and break intervals.
- [x] Random picker — randomly select students, questions or entries from a supplied list.

## Business, Finance and Data

- [x] Compound interest calculator — initial balance, end-of-period contributions, annual interest rate and compounding frequency.
- [x] Loan calculator — fixed-rate monthly payment calculation and amortization schedule.
- [x] Break-even calculator — fixed costs, variable costs and selling price under constant unit economics.
- [x] Profit margin and markup calculator.
- [x] Net present value calculator — discounted cash flows using a rate per period and time-zero initial flow.
- [x] Return on investment calculator — simple gain and return percentage relative to initial investment.
- [x] Inflation calculator — future cost using a user-supplied rate, without presenting it as a forecast.
- [x] CSV and JSON converter — bidirectional table conversion with quoted fields, duplicate/header validation, and bounded local processing.
- [x] Random dataset generator — seeded uniform, normal, or integer x,y samples.
- [x] Correlation and regression calculator — Pearson correlation and reused simple linear regression.

## Deferred or blocked items

No items deferred. If an implementation requires disproportionate effort, dependencies, or external infrastructure, record the reason here and continue with the next suitable item.

## Twenty smallest utility refinement pass

Selected by registered standalone component size, excluding studio/workbench shells. Each utility gets one utility-specific workflow improvement and one layout/presentation improvement.

- [x] **Element Lookup** — added copyable element summary and roomier reference card; verified element search/selection and clipboard feedback.
- [x] **Pricing Simulator** — added next-month customer additions to projections and foregrounded revenue/margin; verified 50 additions produce 290 projected customers and updated revenue.
- [x] **Scenario Planner** — added scenario duplication and weighted contribution display; verified duplicate creation and contribution values.
- [x] **Text Diff Checker** — added whitespace-insensitive comparison and wider editor/result layout; verified whitespace-only changes collapse to no diff.
- [x] **Habit Tracker** — added completion-history CSV export and a horizontally scrollable week grid; verified add/check and CSV download.
- [x] **PDF Compressor** — added source reset, optimized preview, size delta, and structural-only explanation; verified PDF optimization, preview URL, size feedback, and reset.
- [x] **Dilution Calculator** — added selectable unknown with a single blank field and clearer answer/input hierarchy; verified changing the solve target updates the result.
- [x] **Equation Balancer** — added reaction-direction reversal and clearer conservation display; verified reverse action updates the equation.
- [x] **Molar Mass** — added copyable elemental contribution breakdown and larger result presentation; verified a changed formula updates and copies its breakdown.
- [x] **Molarity Calculator** — added mL/L input with value-preserving unit changes and liter-based calculation; verified 1 L becomes 1000 mL.
- [x] **Mole and Mass Converter** — added 3–8 significant-digit precision and responsive dimensional analysis; verified precision selection updates the conversion steps.
- [x] **Proposal Builder** — added discount/tax calculations to totals and Markdown; verified 10% discount plus 5% tax yields $4,725.00 and appears in the downloaded Markdown.
- [x] **Responsive Design Previewer** — added fit-to-panel scaling and responsive address/viewport controls; verified tablet preset and fit toggle.
- [x] **Grade Tracker** — added current/history CSV export and wider, scrollable gradebook; verified course creation and CSV download.
- [x] **Unit Converter** — added accessible copy feedback and recent-pair restoration status with a larger result; verified 100 cm → 1 m and pair restoration feedback.
- [x] **Exam Countdown** — added upcoming/past/all filtering and local-time-safe date minimum; verified creating a future exam and filtering it.
- [x] **KPI Dashboard** — added configurable per-metric increments and larger metric cards; verified quick increment updates the tracked value.
- [x] **Text Tools** — added undo/redo for transformations and replace-input, with expanded work areas; verified uppercase transformation and undo.
- [x] **UUID, Base64 & Timestamp Suite** — added RFC 9562 UUID v7 beside v4 and timestamp disclosure; verified a generated UUID has version 7.
- [x] **Timeboxing Planner** — added next-day plan copy with overlap protection and reset completion state; verified a scheduled block copies to the next day.

Batch verification: production static export built successfully using `/Lycium`; full TypeScript check, targeted ESLint, and `git diff --check` pass. All 20 registered routes returned HTTP 200 and showed no horizontal document overflow at 1280×900 and 390×844. Each added workflow was exercised in Chromium against the production export, and all 20 tools were discoverable through Tools search. Desktop and mobile screenshots for all 20 pages were reviewed in contact sheets. No repository unit or E2E tests were added or run. The Next development route emits a 57 MB eval-source-map chunk and hydrated too slowly for these interaction checks; the minified production export hydrated and passed them. Existing production-build warnings from unrelated Code Studio/Sass/Kokoro/DuckDB imports remain.
