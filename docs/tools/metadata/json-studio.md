---
tool: json-studio
name: "JSON Studio"
classification: utility
subject: "General"
route: /utilities/json-studio
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
---

# JSON Studio

## Purpose and users

Format, minify, inspect, search, and export JSON locally in the browser.

## 2026-12-15 scoped refinement

Added bounded local `.json` file import (5 MB maximum), loading text into the editor even when invalid so the inline parser can guide corrections. Refined editor/inspector sizing and toolbar presentation for responsive use. Existing JSON Pointer inspection and clipboard behavior remain in place.

Verification at that checkpoint: targeted ESLint and `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-16 scoped refinement

- Structure search now traverses the entire parsed document and limits returned matches to 300, so values beyond the initial preview remain discoverable. The root pointer is the empty JSON Pointer, distinct from an empty property name (`/`).
- Reworked inspector rows to show key, type, value preview, and path on separate readable lines. Editor and search controls wait for hydration before accepting input.
- Verification: model tests (3), TypeScript, targeted ESLint, and desktop/mobile Chromium E2E (4) passed, including a match beyond 300 entries and escaped pointer search.

## External references

- [JSON Editor](https://github.com/josdejong/jsoneditor) — competitive / technical / reference only; Tree, code and text modes allow field manipulation; benchmark synchronized views and keyboard-safe node editing, not source reuse.
- [JSONFormatter](https://jsonformatter.org/) — competitive; Documents tree view, syntax validation and conversions; provide parse locations and explicit transform/download controls without uploading user JSON.
- [JSONLint](https://jsonlint.com/) — competitive; Validates and reformats JSON; highlight actionable error location and preserve original draft when invalid.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.
