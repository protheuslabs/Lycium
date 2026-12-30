---
tool: csv-json-converter
name: "CSV and JSON Converter"
classification: utility
subject: "Data & Analysis"
route: /utilities/csv-json-converter
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-26
---

# CSV and JSON Converter

## Purpose and users

Convert ordinary tabular data between quoted CSV and JSON arrays of objects. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Papa Parse](https://www.papaparse.com/docs) — Technical reference, reviewed 2026-12-09. Exports object arrays with one ordered column list and distinguishes empty lines from delimiter-only records through configurable empty-line handling. Apply stable headers and distinguish blank lines from explicit empty fields in Lycium. No code reused.
- [Miller](https://miller.readthedocs.io/en/latest/file-formats/) — Workflow reference, reviewed 2026-12-09. Converts name-indexed records across JSON and CSV through input/output format controls and distinguishes field values from record shape. Keep Lycium’s conversion direction explicit and make preservation versus reshaping of records clear. Docs reviewed; CLI not exercised.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

Check reproducibility, sample-size/assumption cues, and interpretation of outputs; improve one demonstrated gap. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check reproducibility, empty/small/degenerate datasets, and clear interpretation of output.
- **Correctness constraints:** State statistical assumptions, input size/shape limits, and handling of missing or degenerate data.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added drag-and-drop file import with tabular preview and direct CSV/JSON download for the converted result. TypeScript and Chromium verification pass; file preview and converted output verified by uploading a sample CSV via headless Chromium.


2026-12-09 — Preserved explicit empty CSV records and accepted JSON rows with matching keys in a different order, keeping the first row’s headers. Added focused model and browser regressions. Remaining: document how null values and nested objects round-trip; review Quick Tools file preview separately.

## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add drag-and-drop file import, a tabular preview and direct download of the converted file. Verified 2026-12-08 with sample CSV; tabular preview and JSON conversion confirmed.

## 2026-12-16 scoped refinement

- File import detects CSV or JSON and checks the 1 MB limit before reading. Reversing direction uses the current converted result as the new input when valid.
- Added responsive input/output panels, a clear drop target, and a live table preview derived from the current data. CSV cells convert to strings; nested JSON values are serialized into CSV cells.
- TypeScript and targeted ESLint passed with one pre-existing `DataUtilities` hook warning. The local layout was inspected; no automated tests were run for this checkpoint.

## 2026-12-26 reliability pass

Retained the two existing software references. Reviewed the Papa Parse import/export workflow and Miller's file conversion workflow as documented above; this pass does not change the parser or encoding. A slow asynchronous import previously overwrote newer manual edits, direction changes, or more recent files. Use a request revision counter so the latest action wins. Imported file downloads now retain the source basename and change only the format extension, helping distinguish multiple converted datasets. Tests exercise a deliberately delayed file read and real JSON download. No code or dependency reused; no maturity change.

## 2026-12-30 reliability pass
Existing Papa Parse and Miller format references support predictable strict interchange. Reject unexpected unquoted quotes and text after a closed quoted field rather than quietly changing values; retain quoted whitespace. JSON-to-CSV now detects out-of-range numeric values even inside nested data instead of silently emitting null/blank. Existing local parser and column semantics retained; no dependency or upstream code adopted. Model and desktop/mobile regression fixtures added.
