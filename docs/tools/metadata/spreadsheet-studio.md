---
tool: spreadsheet-studio
name: "Spreadsheet Studio"
classification: utility
subject: "Data & Analysis"
route: /utilities/spreadsheet-studio
priority: studio
review_status: reviewed
last_substantive_review: 2026-12-27
maturity: unassessed
reference_minimum: 5
---

# Spreadsheet Studio

## Product direction

Spreadsheet Studio should become a useful, local-first spreadsheet workspace, using established spreadsheet applications as interaction references:

- [Microsoft Excel](https://support.microsoft.com/en-us/accessibility/excel/keyboard-shortcuts-in-excel) — cell navigation and editing, formula-bar workflows, and efficient keyboard interaction.
- [Google Sheets](https://support.google.com/docs/answer/181110?hl=en-en) — browser-friendly multi-sheet workflows, direct cell editing, clipboard operations, and familiar keyboard shortcuts.

These references are targets for usability patterns, not claims of parity. The product should prioritize reliable editing, transparent formulas, accessible navigation, and user-owned workbook data before attempting advanced Excel/Sheets capabilities such as pivots, macros, collaboration, or charting suites.

## Current baseline

The current implementation provides a bounded 26-column grid, multi-sheet editing, local browser persistence, TSV paste into a range, keyboard cell movement, and CSV export. Formula evaluation now uses a validated parser rather than JavaScript evaluation. It supports arithmetic, local and sheet-qualified references, ranges, aggregation and basic logical functions, and returns explicit spreadsheet errors for bad references, unsupported formulas, division by zero, and circular dependencies. This remains a bounded foundation and is not a replacement for Excel or Google Sheets.

## Capability audit — 2026-12-14

| Capability | State | Evidence / limitation |
| --- | --- | --- |
| Bounded editable grid and formula bar | implemented | `SpreadsheetStudioUtility.tsx`; browser interaction coverage is defined in `e2e/spreadsheet-studio.spec.ts`, pending browser execution. |
| Arithmetic and cell dependencies | implemented | `spreadsheetStudioModel.ts` and deterministic model tests. |
| Same-sheet ranges and aggregates | implemented | `SUM`, `AVG`, `AVERAGE`, `MIN`, `MAX`, `MEDIAN`, `COUNT`, and `COUNTA`. |
| Cross-sheet references | implemented | Supports sheet-qualified single-cell references and same-sheet ranges, including quoted names. |
| Logical expressions | implemented | Comparisons, `IF`, `AND`, `OR`, and `NOT`; unsupported syntax yields an explicit error. |
| Circular dependency and invalid-reference reporting | implemented | `#CIRC!`, `#REF!`, `#DIV/0!`, `#VALUE!`, `#NAME?`, `#NUM!`, and `#ERROR!`; range formulas propagate errors and the model is covered deterministically. |
| Local persistence | partial | Existing localStorage document format is retained; autosave/reopen is covered by an E2E case, pending browser execution. Large workbooks and storage-failure recovery remain unverified. |
| CSV export | partial | Exports evaluated active-sheet values. CSV import and workbook-preserving XLSX interchange are not implemented. |
| Dataset profile and safe CSV cleanup | initial | Deterministic profile reports inferred text/number/boolean types, missing and duplicate counts, unique values, numeric range/mean, and blank rows from calculated cell values. Optional trim and blank-row removal apply only to a separate CSV export; source cells/formulas are unchanged. |
| Full spreadsheet parity and visual quality | unassessed | No broad Excel/Sheets comparative or accessibility review has been completed. |

## Open-source implementation review — 2026-12-14

- [HyperFormula licensing](https://handsontable.com/docs/hyperformula/guide/licensing.html) and [4.0 migration notes](https://handsontable.com/docs/hyperformula/guide/migration-from-3.x-to-4.0.html): HyperFormula 3.5.0 is the last GPLv3 release; 4.x is commercially licensed. The 3.5 line is no longer maintained. **Not adopted:** the maintained release requires a commercial license, while the permissive option is frozen and copylefted.
- [`hot-formula-parser` 4.0.0](https://github.com/handsontable/formula-parser): MIT, browser-capable, but the upstream repository is archived (2021). **Not adopted:** the current workbook needs cross-sheet dependency and cycle semantics; an archived parser would require extra unmaintained glue for a still-small formula surface.
- [`@formulajs/formulajs` 4.6.1](https://github.com/formulajs/formulajs): MIT and maintained, with Excel-style function implementations. **Not adopted as the evaluator:** it provides formula functions, not a workbook dependency graph, reference resolution, or circular-reference detection.
- [Univer](https://github.com/dream-num/univer): Apache-2.0 core with a much broader spreadsheet/editor surface; its comparison documentation describes formula integration through HyperFormula and separately licensed commercial capabilities. **Not adopted:** replacing the existing small editor would be a disproportionate UI migration and does not remove the formula licensing constraint.

The present scope needs only a small, non-executable expression grammar over Lycium's existing data model. The parser is limited to the exposed arithmetic, references, ranges, and tested functions; it does not call `eval` or `Function`. Reassess a mature workbook engine before adding XLSX interoperability, large-range recalculation, or advanced Excel compatibility.

### Open-Source Implementations follow-up — 2026-12-28

- **Formula.js** — [repository](https://github.com/formulajs/formulajs), pinned release 4.6.1 / commit `af0f0b41ed9786b795909b93ace268b139cbdb08`. [MIT license](https://github.com/formulajs/formulajs/blob/af0f0b41ed9786b795909b93ace268b139cbdb08/LICENSE) permits commercial copying/distribution with copyright and permission notice retained; package.json declares browser, ESM and CJS entry points. Candidate source locations `src/math-trig.js`, `src/statistical.js`, `src/logical.js` with counterparts `test/math-trig.js`, `test/statistical.js`, `test/logical.js`. Review functions with fixed numeric domains and error semantics before a formula expansion. Its function implementation is not a workbook graph evaluator. Retain SVC-14; reference-only now. Consider selective reuse for an isolated tested function only after verifying dependency licenses (manifest lists bessel ^1.0.2 and jstat ^1.9.6; individual rights not reviewed), precision/error compatibility and browser bundle/security requirements; no copy, fork, dependency or new primitive adopted. Pin upstream provenance, preserve notices and track upstream changes if copying is later justified.
- **SheetJS CE** — current directly adopted dependency pinned to 0.20.3 official tarball in repo package manifest/lockfile, historical Apache-2.0 adoption decision retained. Reference formula documentation below clarifies CE is file interchange, not a full formula recalculation engine. Existing `spreadsheetInterchange.ts` and `spreadsheetInterchange.test.ts` provide the local integration boundary; keep imports lazy and avoid expanding scope into separately licensed formula calculation. Recheck actual package notices, dependency licenses and vulnerabilities at next upgrade. No dependency change in this pass.

## Improvement history — 2026-12-16

- Added a collapsible dataset profile with inferred column types, filled/missing/unique/duplicate counts, and numeric range/mean. Added explicit header, trim-whitespace, and remove-blank-row options for a separate cleaned CSV export. These calculations use evaluated local values; no external upload or source mutation occurs. This first slice does not include charts or broad distribution analysis.
- Verified deterministic profile/export model coverage, focused Spreadsheet Studio browser flows in Chromium desktop and mobile projects, and TypeScript typechecking. The profile panel and controls were visually inspected in the local browser at desktop size; mobile layout is covered by the mobile browser project.

## Next capabilities

- Undo/redo and multi-cell selection with fill operations.
- Row/column insertion, deletion, resizing, and larger or virtualized sheets.
- Number/date formatting, sorting, filtering, and find/replace.
- CSV import and workbook-preserving XLSX interchange; evaluate runtime and license costs before selecting a library.
- Accessibility and performance evaluation on larger datasets.

## External references

- [LibreOffice Calc keyboard shortcuts](https://help.libreoffice.org/latest/en-US/text/scalc/04/01020000.html?DbPAR=BASE&System=WIN) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Range selection, sheet tabs and keyboard formula fill; benchmark selection persistence and repeatable navigation.
- [Apple Numbers formula overview](https://support.apple.com/guide/functions/formulas-overview-ffa0d68c425/web) — competitive/workflow reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Cell/range references and operator/function distinction; clarify formula display versus computed output.
- [Univer](https://github.com/dream-num/univer) — technical/competitive reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Full spreadsheet workspace previously evaluated in Open-Source Implementations above; reference only, compare coherent sheet interactions without importing its editor or commercial features.

- [Microsoft Excel keyboard shortcuts](https://support.microsoft.com/en-us/accessibility/excel/keyboard-shortcuts-in-excel) — interaction reference; no parity claim.
- [Google Sheets formulas](https://support.google.com/docs/table/25273) — formula behavior reference; no parity claim.
- [HyperFormula licensing](https://handsontable.com/docs/hyperformula/guide/licensing.html) — formula-engine licensing decision.
- [`hot-formula-parser`](https://github.com/handsontable/formula-parser) — archived MIT parser evaluated and rejected for new production integration.
- [`@formulajs/formulajs`](https://github.com/formulajs/formulajs) — maintained MIT function library evaluated; not a workbook evaluator.


- [Handsontable selection and undo](https://handsontable.com/docs/16.1/javascript-data-grid/selection/) — technical/interaction reference: mouse/keyboard range selection, active cell, row/column selection and fill controls; companion [undo/redo design](https://handsontable.com/docs/javascript-data-grid/undo-redo/) illustrates grouping multicell edits and restoring selection. Reference only, not a decision to license or install this grid.
- [Zoho Sheet data cleaning](https://help.zoho.com/portal/en/kb/sheet/getting-data-analysis-done/articles/remove-data-duplicates) — competitive/workflow for spreadsheet analysts: detect duplicate/unique counts before acting, choose move/copy/highlight/delete; compare Lycium's existing read-only data profile and explicit cleaned export before proposing destructive editing.
- [Grist table import](https://support.getgrist.com/imports/) — adjacent workflow for tabular-data users: preview incoming data, distinguish append from replace and map columns; compare validation and destination choice, not Grist's relational document backend.
- [SheetJS Community Edition formula format](https://docs.sheetjs.com/docs/csf/features/formulae/) — adopted technical implementation reference: formula storage and result calculation are distinct. Benchmark preservation of supported expressions in round-trip files and honest limitations; see the actual 0.20.3 interchange decision below.

### Ranked product benchmarks — 2026-12-28

First-party documentation reviewed; no new hands-on product comparisons, accessibility/performance benchmarking, or runtime verification. Preserve existing quality profile and historical audits. December 17 delivered CSV/XLSX interchange (limited formula support); the earlier missing-import finding is historical, not a new gap.

| Priority and workflow | Lycium source anchor | Acceptance evidence for next pass |
| --- | --- | --- |
| P1: Range editing and atomic undo | SpreadsheetStudioUtility.tsx tracks selectedCell and real focus; existing TSV paste and name-box fixes. | Excel/Calc/Handsontable: select A1:B3 via pointer and keyboard, paste a 3x2 matrix into selection, undo once restores all previous values, redo once reapplies; selection and focused editable cell stay consistent. Include formulas and intentional blank cells. Add desktop/phone e2e/spreadsheet-studio.spec.ts. |
| P1: Honest workbook interchange | spreadsheetInterchange.ts maps SheetJS workbook sheets; spreadsheetInterchange.test.ts verifies format translation. | SheetJS/Grist: import two named sheets containing supported cross-sheet references, inspect values, export XLSX and reimport; formulas survive and unsupported/truncated content is distinctly communicated, not silently coerced. CSV export remains active-sheet evaluated values, XLSX remains workbook interchange. Add fixture covering malformed/oversize sheet, quoted CSV and formula limitations. |
| P2: Transparent data cleanup | Existing profile and export options use evaluated values; spreadsheetStudioModel.ts supplies shared dependency evaluation. | Zoho: preview duplicate/missing groups, choose a reversible cleaned export, compare exported rows and original workbook unchanged. Preserve explicit header semantics and formula results; add fixture where duplicate displayed results derive from different formulas. |
| P2: Speed and accessibility at intended bounds | Existing bounded grid and dependency caching. | Measure typed edit to dependent-cell repaint using representative supported s1/s2 sheets and report browser/fixture; verify keyboard Tab/Enter/Shift selection and screen reader identification of active cell and errors. Expand virtualization only if measured need, not as a feature count. |

Reuse SVC-14 bounded workbook evaluator (also consumed by Financial Modeling Studio) in docs/shared-primitives.md; preserve non-executable grammar and deterministic dependency tests, plus current lazy-loaded SheetJS adapter. No new dependency or rating promotion.

## 2026-12-17 portfolio consolidation

Added CSV and XLSX interchange with SheetJS CE 0.20.3, including supported formulas. Formatting and unsupported formulas are not preserved.

SheetJS CE 0.20.3 is Apache-2.0, pinned to the official release tarball. The browser loads it only for interchange.

### Dec 27, 2026 — keyboard navigation and direct cell addressing
- Reproduced by source: the name box rejected intermediate text while typing; it now keeps a draft and commits valid references, with Enter jumping focus to the actual target. Enter/Tab in cells now focus the next actual editable cell instead of only changing selection on paper. Multicell paste anchors to the real focused cell.
- Uses existing grid, no new workbook dependency. Existing Excel and Google Sheets keyboard workflow references above inform the design; prior pinned open-source formula implementation review remains applicable, with no source reuse. Browser-local storage and existing formats unchanged.
- Added standalone workflow covering C4 direct addressing, adjacent keyboard navigation and independent cell content in `dec27-studios.spec.ts`; integrated desktop/mobile verification pending. Next: multi-cell range selection with explicit clipboard semantics; no parity or rating promotion.

### Dec 29, 2026 — scoped workflow correction

Formula correctness: the existing evaluator now accepts ABS for signed numeric values, and overflow is propagated as #NUM! to dependent comparisons rather than accepting Infinity as a sortable value. Formula.js pinned math-trig reference above remains reference-only; no code copied. Model tests cover arity, literal/aggregate overflow and dependent comparison; browser workflow prepared. Formula coverage remains limited to documented functions. No assessment score or maturity promotion.

## 2026-12-31 scoped refinement

- Handsontable/Grist workflow references support atomic multi-cell editing and explicit limits: oversize rectangular clipboard pastes now reject without mutating any cells rather than silently losing values; CRLF/CR row endings are handled. Newly added sheets use a case-insensitively unique name and respect the existing 20-sheet interchange limit.
- Existing SheetJS CE integration remains unchanged; no source copied or dependencies added. Native bounded-grid checks provide the scoped interaction and prevent invalid workbook names without introducing a second grid/runtime.
- Focused interchange tests passed for duplicate names, line endings and out-of-bounds rejection; direct-route browser scenario awaits shared production-export verification. No maturity or parity promotion.
