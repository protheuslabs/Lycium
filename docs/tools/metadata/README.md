# Tool development metadata

One compact file per registered tool. Registry identity, route, classification, subject, and description are sourced from `STUDIO_REGISTRY` / `UTILITY_REGISTRY`; this metadata is for development agents and is not imported into the browser bundle.

Use the [software discovery source registry](../../software-discovery-sources.md) for ongoing product, competitor, library, model, and open-source research. Add actionable, dated references to the relevant tool file under **External references**; label the reference role (competitor, user evidence, technical implementation, standards/data), record what was verified and what remains uncertain, and link to the primary source used to confirm claims or licenses. For a proposed product, maintain the same evidence in its `TOOL-###` spec. Do not treat a directory listing as proof of product claims, free access, or reuse rights.

## Open-Source Implementations

Add this dedicated section to the existing tool metadata or `TOOL-###` spec **before choosing an implementation for every new tool or substantive improvement**. Search maintained open-source applications and libraries for the exact capability; do not limit the search to packages or to projects already known as competitors. Keep UX and competitive references under **External references**. An open-source entry should inform a decision, not merely increase a reference count.

Use one compact entry per credible candidate:

| Field | What to record |
|---|---|
| Scope and review | Capability or gap, review date, upstream repository URL, and reviewed release/tag **and/or** exact commit. |
| Reusable source | Revision-pinned links to the relevant source files, modules/components, algorithms, and tests; describe what can be reused and what is still missing. |
| License and obligations | Link the actual repository license at that revision and any relevant dependency or file-specific licenses. Note commercial use, modification, redistribution, notices, attribution, and source-disclosure obligations as applicable. Mark unresolved rights `UNVERIFIED`; do not copy, vendor, depend on, or fork the code until resolved. |
| Fit and opportunity | Maintenance and security evidence, coverage by upstream tests, browser/runtime and deployment compatibility, integration path, constraints, and likely Lycium benefit. |
| Reuse mode and decision | Label `direct dependency integration`, `selective source-code reuse`, `application fork`, or `reference only`. State whether it is proposed, adopted, rejected, or deferred; why it won or lost against existing Lycium code and other candidates; and the next verification or implementation step. |
| Adoption and upkeep | For adopted code, link the Lycium destination, integration tests, and any shared primitive entry. For copied or forked code, pin the upstream revision, record the imported paths and local modifications, link retained notices and licenses, and name who tracks upstream releases, patches, and security advisories and how updates are applied. |

Prefer mature, legally reusable, tested code over equivalent new code. If a licensed, self-contained slice is a better fit than importing the entire dependency, copy and adapt only that slice. Preserve required copyright notices, license files, attribution, and upstream provenance in the distribution and alongside the adopted code as applicable. Register adopted infrastructure in the [shared primitive catalog](../../shared-primitives.md) when it has plausible use beyond the originating tool.

Apply this retroactively during the normal tool rotation. Backfill a tool's record as it comes up; revisit inadequate or unnecessarily limited implementations for evidence-backed replacements, but do not rebuild working tools just to fill the section. Reuse recent evidence when the scope and upstream version still match. If no credible candidate fits, record what you checked, the disqualifying constraint, and why keeping or building the local implementation is preferable. See the [repository-wide open-source-first policy](../../open-source-first-development.md).

## Reference adequacy and lifecycle

For each registered tool maintain meaningful, distinct software references under **External references**: at least two for simple utilities, three for advanced utilities, and five for professional/flagship Studios. Where relevant, distinguish competitive, visual, workflow and technical implementation references; several documentation pages for one product count as one benchmark. Standards/data remain useful supplements, not substitutes for competitive software. The structural checker verifies a minimum number of distinct URLs, not relevance or independent workflow verification; the dated per-tool review is essential. Flagship research should continue to deepen on rotation. For larger professional and flagship Studios, aim for **8–12 distinct, high-value reference products or technical implementations when warranted**, not a new hard URL quota. Keep enough direct competitors to compare the primary workflows, supplement with workflow/visual references and pinned open-source alternatives, and treat standards or data sources as supporting evidence rather than substitute competitors. For each meaningful gap, record the relevant reference capability and interaction pattern, the actual Lycium scope and evidence, and the next scoped acceptance check; independently exercise comparable workflows where accessible and clearly label documentation-only or unverified comparisons. Prioritize high-value gaps, not adding links indiscriminately. Avoid counting irrelevant products, or claiming implementation rights based on documentation.

Lifecycle and disposition are separate from maturity. A tool marked `lifecycle: deprecated` and `autodev: frozen` in its metadata is excluded from routine feature development, redesign and maturity promotion; preserve project data, routes, tests, and shared primitives. Code Studio (`code-playground`) is frozen in favor of [Runium](https://github.com/jakerslam/Runium) by the Dec 27 portfolio decision. Routine maintenance may only address critical correctness, data preservation and shared release blockers; security-sensitive or destructive changes require approval. No retirement or migration is implied.

## Daily rotation record

Use the live Studio and Utility registries and each tool’s lifecycle/AutoDev eligibility for selection and each tool's metadata as the persistent record. The latest dated substantive review and successfully merged user-facing improvement are separate rotation signals. Keep previous history; if a date or count cannot be reconstructed from dated metadata or commit history, mark it unknown rather than inventing it. Drafts and pending checks do not reset the successful-improvement date. Keep reprioritization, verification limits, and the next candidate in the tool's own file.

## Capability review convention

During a substantive per-tool review, list only capabilities that matter to that tool’s agreed user journey and mark each with one of these states: `implemented`, `partial`, `missing`, `improve`, `not applicable`, `research`, or `intentionally excluded`. Link implemented/partial claims to code paths or acceptance evidence; for missing/improve items state the user impact and next action; for research state the unresolved evidence; for intentional exclusions record the boundary and reason. Do not fill matrices by guessing from a route or marketing description. Existing entries without a reviewed matrix remain pending until selected in the prioritized audit.

## Reference-first design review

For a substantial redesign, add a concise `Design reference review` to the existing tool metadata: primary and optional secondary product reference, implementation reference if relevant, dated URLs, observed interaction/layout patterns, desktop/mobile evidence or access limitations, current Lycium friction, prioritized change, and actual post-change verification. Inspect the real product workflow where accessible; cite documentation as documentation, not as proof of hands-on UI behavior. Link retained screenshots only when captured in the repository or other durable workspace location. Keep product-category findings in these tool records or their existing `TOOL-###` specs; do not create a parallel design scorecard.

## Index

| Tool | Type | Subject | Priority | Metadata |
|---|---|---|---|---|
| [Orvane](orvane.md) | studio | Mathematics | Flagship candidate | cataloged; implementation audit pending |
| [Flashcards](flashcards.md) | studio | Study | Flagship candidate | cataloged; implementation audit pending |
| [Molecule Studio](molecule.md) | studio | Chemistry | Flagship candidate | cataloged; implementation audit pending |
| [Periodic Table](periodic-table.md) | studio | Chemistry | Flagship candidate | cataloged; implementation audit pending |
| [Atom Studio](atom.md) | studio | Chemistry | Flagship candidate | cataloged; implementation audit pending |
| [3D Studio](3d-studio.md) | utility | General | Flagship candidate | implementation audited; desktop and mobile Chromium verified |
| [Invoice Studio](invoice-studio.md) | utility | Business & Finance | Standard | invoice draft, preview and direct PDF; production verification pending |
| [Vector Studio](vector-studio.md) | utility | General | Expanded | implementation and desktop/mobile browser workflow reviewed |
| [UI Designer](ui-designer.md) | utility | General | High | separate UI artboards and editable components; desktop/mobile browser workflow verified |
| [Website Studio](website-builder.md) | utility | General | High | editable multi-page projects, portable ZIP export and validated JSON import/export; desktop/mobile browser workflow verified |
| [Diagram Studio](diagram-studio.md) | utility | General | High | structured diagram editing, local documents, JSON interchange reviewed |
| [Architecture Designer](architecture-designer.md) | utility | Engineering | High | typed architecture components, local documents, JSON interchange reviewed |
| [Database Studio](database-studio.md) | utility | Data & Analysis | Expanded | implemented; static browser verification complete |
| [Code Studio](code-playground.md) | utility | General | Maintenance-only | Deprecated / frozen; IDE development moved to Runium |
| [Reaction Studio](reaction.md) | studio | Chemistry | Flagship candidate | cataloged; implementation audit pending |
| [Particle Studio](particle.md) | studio | Chemistry | Flagship candidate | cataloged; implementation audit pending |
| [Blackboard](blackboard.md) | studio | Creative | Flagship candidate | cataloged; implementation audit pending |
| [Slideshow](slideshow.md) | studio | Creative | Flagship candidate | cataloged; implementation audit pending |
| [Practice Studio](practice.md) | studio | Learning | Flagship candidate | cataloged; implementation audit pending |
| [Scientific Calculator](scientific-calculator.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Unit Converter](unit-converter.md) | utility | Science | Standard | cataloged; implementation audit pending |
| [Element Lookup](element-lookup.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Molar Mass](molar-mass.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Mole and Mass Converter](mole-mass.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Molarity Calculator](molarity.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Dilution Calculator](dilution.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Equation Balancer](equation-balancer.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Fraction Calculator](fraction-calculator.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Percentage Calculator](percentage-calculator.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Scientific Notation Converter](scientific-notation.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Significant Figures Calculator](significant-figures.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Quadratic Equation Solver](quadratic-solver.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Simultaneous Equation Solver](simultaneous-equations.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Matrix Calculator](matrix-calculator.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Vector Calculator](vector-calculator.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Descriptive Statistics Calculator](descriptive-statistics.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Probability Distribution Calculator](probability-distributions.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Empirical Formula Calculator](empirical-formula.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Ideal Gas Law Calculator](ideal-gas-law.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [pH Calculator](ph-calculator.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Half-life Calculator](half-life-calculator.md) | utility | Chemistry | Standard | cataloged; implementation audit pending |
| [Physical Constants Reference](physical-constants.md) | utility | Science | Standard | cataloged; implementation audit pending |
| [Spreadsheet Studio](spreadsheet-studio.md) | utility | Data & Analysis | Expanded | formula model and desktop/mobile persistence workflow reviewed |
| [Ohm’s Law Calculator](ohms-law.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Resistor Color Code Decoder](resistor-color-code.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Series and Parallel Resistance Calculator](resistance-calculator.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Voltage Divider Calculator](voltage-divider.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Electrical Power Calculator](electrical-power.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Kinematics Calculator](kinematics-calculator.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Torque Calculator](torque-calculator.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Stress and Strain Calculator](stress-strain-calculator.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Reynolds Number Calculator](reynolds-number.md) | utility | Engineering | Standard | cataloged; implementation audit pending |
| [Number Base Converter](number-base-converter.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [GPA Calculator](gpa-calculator.md) | utility | Study & Teaching | High | cataloged; implementation audit pending |
| [Weighted Grade Calculator](weighted-grade-calculator.md) | utility | Study & Teaching | High | cataloged; implementation audit pending |
| [Final Exam Grade Calculator](final-exam-grade-calculator.md) | utility | Study & Teaching | High | cataloged; implementation audit pending |
| [Word and Character Counter](word-counter.md) | utility | Study & Teaching | High | cataloged; implementation audit pending |
| [Reading and Speaking Time Estimator](reading-time-estimator.md) | utility | Study & Teaching | High | cataloged; implementation audit pending |
| [Reading Tracker](reading-tracker.md) | utility | Study & Teaching | High | page progress and deadline-based pace; rendered review pending |
| [Citation Formatter](citation-formatter.md) | utility | Study & Teaching | High | cataloged; implementation audit pending |
| [LaTeX Equation Editor](latex-equation-editor.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Mathematical Symbol Picker](math-symbol-picker.md) | utility | Mathematics | Standard | cataloged; implementation audit pending |
| [Pomodoro Timer](pomodoro-timer.md) | utility | Study & Teaching | Flagship candidate | cataloged; implementation audit pending |
| [Study Radio](study-radio.md) | utility | Study & Teaching | Flagship candidate | reviewed |
| [Ambient Sound Mixer](ambient-sound-mixer.md) | utility | Study & Teaching | Flagship candidate | cataloged; implementation audit pending |
| [Task Manager](task-manager.md) | utility | Study & Teaching | Flagship candidate | reviewed |
| [Exam Countdown](exam-countdown.md) | utility | Study & Teaching | High | reviewed |
| [Timeboxing Planner](timeboxing-planner.md) | utility | Study & Teaching | High | reviewed |
| [Habit Tracker](habit-tracker.md) | utility | Study & Teaching | High | reviewed |
| [Goal Tracker](goal-tracker.md) | utility | Study & Teaching | High | reviewed |
| [Grade Tracker](grade-tracker.md) | utility | Study & Teaching | High | reviewed |
| [Mind Map and Concept Map](mind-concept-map.md) | utility | Study & Teaching | High | reviewed |
| [Academic Planner](academic-planner.md) | utility | Study & Teaching | Medium | implemented |
| [Priority Matrix](priority-matrix.md) | utility | Study & Teaching | High | quadrant reassignment and responsive task board; rendered review pending |
| [Notebook](notebook.md) | utility | Study & Teaching | Flagship candidate | reviewed |
| [Notebook Studio](notebook-studio.md) | utility | Study & Teaching | Flagship candidate | implemented; Chromium runtime and mobile layout verified; Safari/Firefox pending |
| [Reference Manager](reference-manager.md) | utility | Study & Teaching | Flagship candidate | reviewed |
| [Speech Studio](text-to-speech-reader.md) | studio | Audio | Flagship candidate | implementation in progress; maturity M2 |
| [Speech Reader](speech-reader.md) | utility | Study & Teaching | Standard | implementation in progress; compact access to shared Speech Studio service |
| [Audio Studio](audio-editor.md) | utility | Audio | Expanded | implemented; desktop/mobile browser verification in progress |
| [Random Picker](random-picker.md) | utility | Study & Teaching | High | cataloged; implementation audit pending |
| [Compound Interest Calculator](compound-interest.md) | utility | Business & Finance | Standard | cataloged; implementation audit pending |
| [Loan Calculator](loan-calculator.md) | utility | Business & Finance | Standard | cataloged; implementation audit pending |
| [Break-even Calculator](break-even-calculator.md) | utility | Business & Finance | Standard | cataloged; implementation audit pending |
| [Profit Margin and Markup Calculator](profit-margin-calculator.md) | utility | Business & Finance | Standard | cataloged; implementation audit pending |
| [Net Present Value Calculator](net-present-value.md) | utility | Business & Finance | Standard | cataloged; implementation audit pending |
| [Return on Investment Calculator](roi-calculator.md) | utility | Business & Finance | Standard | cataloged; implementation audit pending |
| [Inflation Calculator](inflation-calculator.md) | utility | Business & Finance | Standard | cataloged; implementation audit pending |
| [CSV and JSON Converter](csv-json-converter.md) | utility | Data & Analysis | Standard | format-aware import, reversible conversion, and responsive preview; local browser reviewed |
| [Random Dataset Generator](random-dataset-generator.md) | utility | Data & Analysis | Standard | cataloged; implementation audit pending |
| [Correlation and Regression Calculator](correlation-regression.md) | utility | Data & Analysis | Standard | cataloged; implementation audit pending |
| [Hypothesis Testing Calculator](hypothesis-testing.md) | utility | Mathematics | Standard | implementation audited; partial browser review pending |
| [Regex Tester and Explainer](regex-tester.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [Boolean Algebra Playground](boolean-algebra.md) | utility | Mathematics | Standard | implementation audited; partial browser review pending |
| [Writing Clarity Check](writing-clarity.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [Syllabus Schedule Extractor](syllabus-extractor.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [Timezone Overlap Finder](timezone-overlap.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [Group Expense Splitter](expense-splitter.md) | utility | Business & Finance | Standard | implementation audited; partial browser review pending |
| [Subscription and Work-Hours Audit](subscription-budget.md) | utility | Business & Finance | Standard | implementation audited; partial browser review pending |
| [Color Palette and Contrast Studio](color-contrast-studio.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [Image Crop and Redactor](image-redactor.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [PDF Merger and Splitter](pdf-organizer.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [Password Generator](password-generator.md) | utility | General | Standard | selected character-set guarantees, constraint-aware entropy, and responsive result card; desktop/mobile browser checks passed |
| [Screen Recorder](screen-recorder.md) | utility | Study & Teaching | Standard | elapsed timer, microphone permission feedback, capture cleanup, and local recording clear; mocked desktop/mobile E2E passed |
| [QR Code and Card Generator](qr-generator.md) | utility | Study & Teaching | Standard | implementation audited; partial browser review pending |
| [SQL on CSV and JSON Scratchpad](sql-scratchpad.md) | utility | Data & Analysis | Standard | session query history, stale-result protection, and responsive explorer; local layout reviewed |
| [Transcription Studio](transcription-studio.md) | studio | Audio | Flagship candidate | implementation audited; partial browser review pending |
| [Checklist Builder](checklist-builder.md) | utility | Study & Teaching | Standard | partial workflow review |
| [Time Tracker](time-tracker.md) | utility | Study & Teaching | Standard | partial workflow review |
| [Life Dashboard](life-dashboard.md) | utility | General | Standard | Daily priorities with completion tracking and responsive quick links; browser review pending |
| [Workload Planner](workload-planner.md) | utility | Study & Teaching | Standard | Inline commitment-hour editing and capacity-aware weekly schedule; browser review pending |
| [Daily Journal](daily-journal.md) | utility | Study & Teaching | Standard | Calendar-day navigation, duplicate-safe prompts, and responsive writing area; browser review pending |
| [Memory Palace Builder](memory-palace.md) | utility | Study & Teaching | Standard | Explicit answer reveal and session recall ratings with responsive station cards; browser review pending |
| [Personal Wiki](personal-wiki.md) | utility | Study & Teaching | Standard | Body search, all-page Markdown export, and responsive editor/sidebar; browser review pending |
| [Idea Incubator](idea-incubator.md) | utility | Study & Teaching | Standard | Stage filters and counts with impact/effort ranking; browser review pending |
| [API Studio](api-studio.md) | utility | General | Standard | HEAD/PATCH requests and compact response views; local browser reviewed |
| [JSON Schema Validator](json-schema.md) | utility | General | Standard | JSON formatting controls and responsive schema/data editors; browser review pending |
| [Form Builder](form-builder.md) | utility | General | Standard | editable and reorderable fields, live validation, and JSON export; local browser reviewed |
| [Subtitle Editor](subtitle-editor.md) | utility | General | Standard | validated SRT import, chronological cue editing, and responsive cue list; desktop/mobile browser checks passed |
| [Teleprompter](teleprompter.md) | utility | Study & Teaching | Standard | Space/arrow shortcuts, responsive stage and center reading guide; desktop/mobile browser checks passed |
| [Barcode Generator](barcode-generator.md) | utility | General | Standard | Code 39 SVG/PNG export with responsive preview; browser review pending |
| [Image to PDF](image-to-pdf.md) | utility | General | Standard | reorder and preview image pages |
| [HEIC to JPG](heic-to-jpg.md) | utility | General | Standard | local HEIC conversion |
| [File Converter](file-converter.md) | utility | General | Standard | explicit conversion and quality controls |
| [OCR Scanner](ocr-scanner.md) | utility | General | Standard | editable text export and responsive preview |
| [Batch File Renamer](batch-renamer.md) | utility | General | Standard | scoped refinement |
| [Duplicate File Finder](duplicate-file-finder.md) | utility | General | Standard | scoped refinement |
| [PDF Compressor](pdf-compressor.md) | utility | General | Standard | scoped refinement |
| [PDF Page Extractor](pdf-extractor.md) | utility | Study & Teaching | Standard | scoped refinement |
| [Markdown Table Builder](markdown-table.md) | utility | General | Standard | scoped refinement |
| [Cron Builder](cron-builder.md) | utility | General | Standard | scoped refinement |
| [Text Tools](text-tools.md) | utility | General | Standard | scoped refinement |
| [Developer Encoding](dev-encoding.md) | utility | General | Standard | scoped refinement |
| [Text Diff](text-diff.md) | utility | General | Standard | scoped refinement |
| [SVG Optimizer](svg-optimizer.md) | utility | General | Standard | scoped refinement |
| [Screenshot Studio](screenshot-studio.md) | utility | Study & Teaching | Standard | scoped refinement |
| [PDF to Image](pdf-to-image.md) | utility | General | Standard | selectable page ranges and resolution; responsive PNG previews |
| [QR Code Scanner](qr-scanner.md) | utility | General | Standard | drag/drop intake and individual decoded-result actions; local layout reviewed |
| [File Checksum Calculator](file-checksum.md) | utility | General | Standard | local JSON/sidecar verification, drag/drop file selection, and responsive hash comparison; desktop/mobile browser checks passed |
| [Image Metadata Viewer & Stripper](image-metadata.md) | utility | General | Standard | local drag/drop import, clear file details, and safe animated-GIF rejection; desktop/mobile browser checks passed |
| [JSON Studio](json-studio.md) | utility | General | Standard | full-document structure search and readable pointer rows; desktop/mobile browser checks passed |
| [Meeting Planner](meeting-planner.md) | utility | Study & Teaching | Standard | local agenda timing and action tracking; scoped browser checks passed |
| [Markdown Editor](markdown-editor.md) | utility | Study & Teaching | Standard | sanitized rendered preview and mobile pane switch; desktop/mobile browser checks passed |
| [Job Application Tracker](job-tracker.md) | utility | Business & Finance | Standard | Follow-up dates, stage filters, and CSV export; browser review pending |
| [Text Expander](text-expander.md) | utility | Study & Teaching | Standard | Collision-safe shortcuts and JSON snippet export; browser review pending |
| [Decision Matrix](decision-matrix.md) | utility | Study & Teaching | Standard | partial workflow review |
| [Dice & Probability Simulator](dice-simulator.md) | utility | General | Standard | partial workflow review |
| [Financial Modeling Studio](financial-modeling.md) | utility | Business & Finance | Expanded | monthly multi-stream cash scenarios with IndexedDB persistence; desktop/mobile browser workflows verified |
| [Floor Plan Designer](floor-plan-designer.md) | utility | General | Expanded | dimensioned room, openings, furniture, local project workflow; desktop/mobile browser workflows verified; narrow-container visual retest pending |
| [Packing List](packing-list.md) | utility | General | Standard | template merge preserves custom items; progress and persistence refinement; browser review pending |
| [Travel Planner](travel-planner.md) | utility | General | Standard | Markdown itinerary export and theme-consistent responsive presentation; browser review pending |
| [Weekly Budget Planner](weekly-budget.md) | utility | Business & Finance | Standard | CSV export and weekly budget progress view; browser review pending |
| [Meal & Grocery Planner](meal-planner.md) | utility | General | Standard | Markdown meal/grocery export and gathered progress; browser review pending |
| [Gift Planner](gift-planner.md) | utility | General | Standard | CSV gift list and planned/purchased budget summaries; browser review pending |
| [Personal Inventory](personal-inventory.md) | utility | General | Standard | CSV inventory export and warranty status; browser review pending |
| [Chore Planner](chore-planner.md) | utility | General | Standard | Frequency filters and completion progress; browser review pending |
| [Home Maintenance Tracker](home-maintenance.md) | utility | General | Standard | CSV due schedule and responsive due-status view; browser review pending |
| [Schedule Poll](schedule-poll.md) | utility | Study & Teaching | Standard | CSV vote export, case-insensitive participant matching, and vote visualization; browser review pending |
| [Event Planner](event-planner.md) | utility | General | Standard | Markdown event/RSVP export and Lycium-themed responsive planner; browser review pending |
| [Relationship Manager](relationship-manager.md) | utility | General | Standard | CSV contact export and responsive check-in list; browser review pending |
| [Digital Decluttering Workspace](digital-declutter.md) | utility | General | Standard | Area filters and persistent empty-state handling; browser review pending |
| [Distraction Log](distraction-log.md) | utility | Study & Teaching | Standard | Seven-day/all-time category summaries and safe CSV export; browser review pending |
| [Routine Builder](routine-builder.md) | utility | Study & Teaching | Standard | Reorderable timed routine and completion progress; browser review pending |
| [Sleep Cycle Planner](sleep-planner.md) | utility | General | Standard | Configurable cycle assumption and estimate-focused presentation; browser review pending |
| [Screen Time Journal](screen-time-journal.md) | utility | Study & Teaching | Standard | Local-calendar range filters, category summaries, and safe CSV export; browser review pending |
| [Terminal Trainer](terminal-trainer.md) | utility | Engineering | Standard | scoped refinement; partial browser verification |
| [Pricing Simulator](pricing-simulator.md) | utility | Business & Finance | Standard | scoped refinement; partial browser verification |
| [Responsive Design Previewer](responsive-preview.md) | utility | General | Standard | scoped refinement; partial browser verification |
| [Signature Maker](signature-maker.md) | utility | General | Standard | scoped refinement; partial browser verification |
| [Business Model Canvas](business-model-canvas.md) | utility | Business & Finance | Standard | scoped refinement; partial browser verification |
| [Aspect Ratio & CSS Shadow Studio](design-helpers.md) | utility | General | Standard | scoped refinement; partial browser verification |
| [KPI Dashboard Builder](kpi-dashboard.md) | utility | Business & Finance | Standard | scoped refinement; partial browser verification |
| [Scenario Planner](scenario-planner.md) | utility | Business & Finance | Standard | scoped refinement; partial browser verification |
| [Proposal Builder](proposal-builder.md) | utility | Business & Finance | Standard | scoped refinement; partial browser verification |
| [SOP Builder](sop-builder.md) | utility | Business & Finance | Standard | scoped refinement; partial browser verification |
| [Recipe Studio](recipe-studio.md) | utility | General | standard | provisional review |
| [Wardrobe Planner](wardrobe-planner.md) | utility | General | standard | provisional review |
| [Interactive Chart Builder](chart-builder.md) | utility | Data & Analysis | standard | provisional review |
| [Argument Mapper](argument-mapper.md) | utility | Study & Teaching | standard | provisional review |
| [Planner](planner.md) | studio | Study | Standard | metadata reference audit; maturity unassessed |
| [Image Compressor & Converter](image-converter.md) | utility | General | Standard | metadata reference audit; maturity unassessed |
| [PDF to Image & Image to PDF](pdf-image-converter.md) | utility | Study & Teaching | Standard | metadata reference audit; maturity unassessed |
| [Favicon Generator](favicon-generator.md) | utility | General | Standard | metadata reference audit; maturity unassessed |
| [Algorithm Visualizer](algorithm-visualizer.md) | utility | Engineering | Standard | metadata reference audit; maturity unassessed |
| [Database Designer](database-designer.md) | utility | General | Standard | metadata reference audit; maturity unassessed |
| [Family Organizer](family-organizer.md) | utility | General | Standard | metadata reference audit; maturity unassessed |

## Reference research notes

Reference links are starting points, not endorsement or permission to reuse code/assets. Validate terms and current behavior before integration. The linked official product pages and help materials were checked on 2026-12-07 for the curated references; provider-specific permission details remain tracked in the productivity checklist.

- Desmos describes expression-list graphing, settings, keyboard resources, and share/export workflows; compare these interaction patterns with Orvane while retaining Lycium’s teaching context.
- GeoGebra separates graph, algebra, tools, and table views; assess which coordinated views help learners and which would overcomplicate Orvane.
- PhET offers concept-specific simulations and inclusive-feature notes; use it to review model assumptions and learning objectives for scientific Studios, not to copy visuals.
- Ptable highlights responsive property layouts, trends, keyboard access, deep links, and data provenance; its web application/branding are copyrighted, so use only as an interaction reference.
- Anki centers on recall ratings and scheduled reviews; Quizlet documents card orientation, shuffle, and keyboard/touch interaction. Compare these against Lycium’s existing spaced-repetition model.
- Calculator.net groups free calculators and gives contextual assumptions; its own site states its calculators are individually implemented. Treat it as a UX/reference destination, not a dependency or source to copy.
- All About Circuits explains Ohm’s Law and voltage divider assumptions with worked examples; use for explanatory constraints, then verify formulas independently.
- Zotero’s docs distinguish quick formatted output from a full reference-management workflow and use CSL styles; the existing Citation Formatter remains intentionally narrower.
- Flow, Pomofocus, and Flocus document phase/cycle, configurable modes, task integration, and focus presentation. Study their information hierarchy; do not claim equivalent operating-system alarms in the browser.
- MolView/Avogadro document molecule sketching and editing; separate 2D/3D depiction from energetics or validated prediction.
- Noisli documents independent sound layers and saved combinations; compare the workflow while keeping Lycium audio procedurally generated and local.

## Audit state

The registered tool inventory has 186 entries (13 Studios, 173 utilities) as of 2026-12-27. The Dec 27 reference audit reviewed every registry record, created six missing metadata/profile pairs, normalized five invalid profile tiers without changing any scores, and updated 155 tool records. Standard External references coverage increased from 374 to 695 distinct per-tool URLs (116 tools were below the current numerical floor; zero remain below it). The audit uses 100 simple, 58 advanced and 28 professional/flagship reference floors (including advanced-classified full workspaces). These are documentation references and coverage checks, not independent competitive evaluations, proof of license suitability, or product maturity promotions. [Assessment platform metadata](../../assessments/tool-metadata.md) is preserved separately because it is a platform system rather than a tool-registry entry.

## Competitive maturity records

For every core tool, include a `Competitive maturity assessment` in its metadata. Use `M0`–`M5` only when supported by a dated implementation and rendered-UX review; otherwise write `unassessed`. Include scope/workflows, primary and secondary references, a workflow capability matrix, evidence, capability/usability/performance gaps, differentiation, prioritized tasks, and explicit advancement conditions. The assessment belongs beside the tool's existing audit and improvement history, not in a separate maturity database. The checklist and discovery workflow govern review cadence. The first assessments remain `unassessed` for core products whose actual workflow/render has not been reviewed; cataloging is not an assessment.

- Every registered entry must have a metadata file and appear in the index; registry counts are checked by `pnpm check:tool-metadata`.
- Registry identity and route fields are copied from the current source registry as of 2026-12-07; run the metadata coverage check after registry changes.
- The initial pass is catalog metadata, not a substitute for a full per-tool interaction/scientific audit. Tool-specific limitations and improvement histories remain explicitly pending until inspected.
