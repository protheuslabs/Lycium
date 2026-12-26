---
tool: signature-maker
name: "Signature Maker"
classification: utility
subject: "General"
route: /utilities/signature-maker
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Signature Maker

## External references

- [MDN pointer events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events) — Documents pointer capture and touch interactions.

## 2026-12-16 compact utility refinement

Adds responsive ink controls, stroke undo, clear and transparent PNG export. Pointer capture supports mouse, pen and touch.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.

## Software references (reviewed 2026-12-26)

- [SignWell signature maker](https://www.signwell.com/online-signature/) — competitive workflow reference, offers drawing, selecting ink color and transparent PNG export for document placement.
- [Signature Pad](https://github.com/szimek/signature_pad) — technical/interaction reference; upstream README describes undo, drawing from point groups and removing empty margins. Opportunity: redo and tight transparent crop without relying on an external service.

## Open-Source Implementations

[signature_pad](https://github.com/szimek/signature_pad), package version 5.1.10, src/signature_pad.ts, README undo/trim sections and package test entry points; [MIT license](https://github.com/szimek/signature_pad/blob/master/LICENSE) requires keeping notices on redistribution. Reference only; use the existing point/stroke model and Canvas API for redo and alpha-bound cropping. No code copied, dependency or upstream maintenance obligation introduced.

## 2026-12-26 workflow pass

Undo is reversible with Redo until a new stroke or Clear. Optional trim removes empty transparent outer pixels to make signature placement in another document easier, without changing the existing full-canvas default PNG. Browser test checks undo/redo and actual downloaded PNG dimensions. No storage or external transfer changes.
