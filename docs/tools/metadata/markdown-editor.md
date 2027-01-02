---
tool: markdown-editor
name: "Markdown Editor"
classification: utility
subject: "Study & Teaching"
route: /utilities/markdown-editor
priority: standard
review_status: reviewed
maturity: unassessed
last_substantive_review: 2026-12-29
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

- [Typora](https://typora.io/) — competitive/visual; Documents live rendered editing, tables, code blocks and outlines; streamline source/preview transitions, preserve cursor and scroll, and keep imported text untouched until explicit edits.
- [HackMD](https://hackmd.io/) — competitive/workflow; Documents a Markdown workspace for shared notes; benchmark clear editing and reading separation plus portable Markdown, without claiming realtime collaboration.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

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

## External product references (reviewed 2026-12-25)

- [Zettlr Markdown keyboard shortcuts](https://docs.zettlr.com/en/reference/keyboard-shortcuts.html) (primary workflow): Ctrl/Cmd+B, I and K format selections without taking hands off the keyboard.
- [Typora shortcut keys](https://support.typora.io/Shortcut-Keys/) (secondary workflow): uses keyboard shortcuts to insert or modify formatting styles.
- Reviewed documentation, not installed applications. Existing sanitized preview and toolbar were retained.

## Open-source implementations

- Reference only: [Zettlr CodeMirror shortcuts](https://github.com/Zettlr/Zettlr/blob/20f54980b04e61cc6a36571a9615f16d171c697a/source/common/modules/markdown-editor/keymaps/shortcuts.ts), revision 20f5498 reviewed 2026-12-25, [GPL-3.0](https://github.com/Zettlr/Zettlr/blob/20f54980b04e61cc6a36571a9615f16d171c697a/LICENSE). Editor-specific CodeMirror command helpers do not fit the existing lightweight textarea; reusing Lycium's selection-aware insertion is a smaller direct implementation. No new dependencies, source copied, or fork; upstream security/tests/dependency licensing not audited because reuse rejected.

## 2026-12-25 scoped acceptance

On a focused editor, Control/Command+B, I and K reuse the existing selection-preserving toolbar commands (without handling modified/IME keystrokes). Keyboard shortcut labels added. Desktop and Pixel 7 production-mode component fixtures verified selection retention and rendered bold/italic across preview and mobile pane switching. Full native route, Quick Tools and deployment gates remain. Next: native keyboard and assistive-technology review, including link insertion and editor undo.

## 2026-12-29 focused workflow refinement

Revision-checked asynchronous import prevents a slow file read from overwriting newer typed text or a newer import. Existing reference-only Zettlr review and shared Marked/DOMPurify renderer retained; no source copied and no dependency changes. Browser scenario resolves a delayed file read after editing; next: opt-in draft persistence and import undo. Verification claims limited to tests actually executed in release validation; no competitive parity or maturity promotion.

## 2027-01-02 import recovery

Existing Typora/HackMD references support keeping working Markdown intact through source/preview and portable-file workflows. A successful file import previously discarded the current draft and export filename even if the wrong file was selected. Restore both via one-step Undo import before subsequent editing; existing revision guards still block late reads from replacing newer work. Retain shared Marked/DOMPurify rendering and file APIs; no dependency or upstream code adopted. Dedicated desktop/mobile browser scenario checks restored content and downloaded filename/bytes; final verification belongs to release validation. Next: evaluate explicit local recovery checkpoints without exposing private drafts.
