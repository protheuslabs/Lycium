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


## 2026-12-17 portfolio consolidation

Added CSV and XLSX interchange with SheetJS CE 0.20.3, including supported formulas. Formatting and unsupported formulas are not preserved.

SheetJS CE 0.20.3 is Apache-2.0, pinned to the official release tarball. The browser loads it only for interchange.

### Dec 27, 2026 — keyboard navigation and direct cell addressing
- Reproduced by source: the name box rejected intermediate text while typing; it now keeps a draft and commits valid references, with Enter jumping focus to the actual target. Enter/Tab in cells now focus the next actual editable cell instead of only changing selection on paper. Multicell paste anchors to the real focused cell.
- Uses existing grid, no new workbook dependency. Existing Excel and Google Sheets keyboard workflow references above inform the design; prior pinned open-source formula implementation review remains applicable, with no source reuse. Browser-local storage and existing formats unchanged.
- Added standalone workflow covering C4 direct addressing, adjacent keyboard navigation and independent cell content in `dec27-studios.spec.ts`; integrated desktop/mobile verification pending. Next: multi-cell range selection with explicit clipboard semantics; no parity or rating promotion.
