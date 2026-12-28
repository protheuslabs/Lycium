---
tool: daily-journal
name: "Daily Journal"
classification: utility
subject: "Study & Teaching"
route: /utilities/daily-journal
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-15
---

# Daily Journal

## Purpose and users

Write private, browser-local reflections keyed by local calendar date.

## 2026-12-15 scoped refinement

Added previous-day, next-day, and return-to-today controls. Prompt buttons now avoid inserting an exact prompt already present in that entry. The writing surface and date/prompt toolbar use responsive theme-token styling.

Verification: targeted ESLint exited 0 without diagnostics; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 utility follow-up

A recorded-entry selector jumps directly to a saved date.

Verification: targeted desktop/mobile browser workflow and TypeScript checks.

## External references

- [Day One JSON import](https://dayoneapp.com/guides/import-export/importing-data-from-json-files/) — Help describes restoring journal-native JSON archives.
- [Joplin import/export](https://joplinapp.org/help/apps/import_export/) — Help describes portable backup formats designed for re-import.

First-party documentation reviewed 2026-12-25; no signed-in reference session or code/assets copied.

## 2026-12-25 reference-backed workflow refinement

**Restore local journal backup with existing dates protected.** Previously export had no recovery path. Import the existing Lycium date-to-text JSON format, validate every date and text before offering a preview, and add only missing dates after user confirmation. All existing entries, even blank records, remain unchanged; malformed input is rejected atomically. Uses existing local storage/export format; browser-local only, max 2 MB, not compatible with other apps’ file formats.

Verification: scoped minified React production-mode component workflows on Desktop Chromium and Pixel 7; route regression added in `apps/lycium-web/e2e/dec25-planning-parity.spec.ts`. Focused model tests and strict scoped TypeScript pass. Full app CI, standalone/Quick Tools integration and production deployment checks remain pending; maturity unchanged. Next: verify actual deployed workflow on both profiles.

## 2026-12-28 recorded-days consistency

The empty-entry date was counted as a recorded day but omitted from the jump-to-entry list. Count and enable navigation only for actual text, while preserving blank backup records and the existing import-conflict policy (Day One/Joplin references remain relevant). Route regression in `e2e/dec28-life.spec.ts` exercises writing, clearing, reload and backup availability. No external dependency or maturity promotion. Next: inspect search navigation when many entries exist.
