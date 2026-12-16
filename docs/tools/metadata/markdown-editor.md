---
tool: markdown-editor
name: "Markdown Editor"
classification: utility
subject: "Study & Teaching"
route: /utilities/markdown-editor
priority: standard
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-16
---

# Markdown Editor

## User journey and scope

Write Markdown with selection-aware formatting buttons, inspect a rendered document, copy source, and export a `.md` file. This is a lightweight local editor; it does not provide collaborative editing or cloud storage.

## Implementation and safety

- Reuses `NotebookMarkdownPreview`, the existing `marked` + `DOMPurify` rendering path also used by Notebook Studio. No new dependency or parallel renderer was introduced.
- Markdown is rendered as formatted HTML. Sanitization removes unsafe markup/attributes; remote images are shown as blocked placeholders by the shared renderer.
- Desktop shows editor and preview together. At narrow widths, Edit/Preview controls switch panes to avoid stacking a small editor and small preview in a constrained viewport.

## External references

- [Marked repository](https://github.com/markedjs/marked) — Markdown parser already used by the shared renderer (`marked@18.4.1` in the lockfile).
- [DOMPurify repository](https://github.com/cure53/DOMPurify) — sanitizer already used by the shared renderer (`dompurify@3.5.1` in the lockfile).

## 2026-12-16 scoped refinement

- Replaced the raw-source “preview” with the shared sanitized Markdown renderer, including headings, lists, code, links, tables, and existing math rendering behavior.
- Added a narrow-screen Edit/Preview switch while preserving the side-by-side editing workflow on desktop.
- Verification: TypeScript, targeted ESLint, and desktop/mobile Chromium E2E (2 passed). The test checks actual rendered headings/lists/code, sanitization of script and `javascript:` URL input, pane switching, and horizontal overflow. Desktop and mobile layouts were visually inspected.

## Next review

Review keyboard navigation and formatting-toolbar behavior with assistive technology; assess long-document preview performance before adding further editor features. No maturity score is assigned.

## 2026-12-16 scoped refinement

- Added bounded local Markdown import and preserve the source name on export.
- Placed import alongside the existing editor actions.
- TypeScript and targeted ESLint checked. Browser import remains unverified.
