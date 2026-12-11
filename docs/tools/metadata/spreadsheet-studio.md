---
tool: spreadsheet-studio
name: "Spreadsheet Studio"
classification: utility
subject: "Data & Analysis"
route: /utilities/spreadsheet-studio
priority: studio
review_status: implementation-audited-partial
last_substantive_review: 2026-12-11
maturity: experimental
---

# Spreadsheet Studio

## Product direction

Spreadsheet Studio should become a useful, local-first spreadsheet workspace, using established spreadsheet applications as interaction references:

- [Microsoft Excel](https://support.microsoft.com/en-us/accessibility/excel/keyboard-shortcuts-in-excel) — cell navigation and editing, formula-bar workflows, and efficient keyboard interaction.
- [Google Sheets](https://support.google.com/docs/answer/181110?hl=en-en) — browser-friendly multi-sheet workflows, direct cell editing, clipboard operations, and familiar keyboard shortcuts.

These references are targets for usability patterns, not claims of parity. The product should prioritize reliable editing, transparent formulas, accessible navigation, and user-owned workbook data before attempting advanced Excel/Sheets capabilities such as pivots, macros, collaboration, or charting suites.

## Current baseline

The current implementation provides a bounded 26-column grid, basic arithmetic and `SUM`/`AVG`/`MIN`/`MAX` formulas, multiple sheets, local browser persistence, TSV paste into a range, keyboard cell movement, and CSV export. This remains an experimental foundation and is not a replacement for Excel or Google Sheets.

## Next capabilities

- Validated formula language and clearer formula errors.
- Undo/redo and multi-cell selection with fill operations.
- Row/column insertion, deletion, resizing, and larger or virtualized sheets.
- Number/date formatting, sorting, filtering, and find/replace.
- Import/export that preserves workbook and sheet structure.
- Accessibility and performance evaluation on larger datasets.
