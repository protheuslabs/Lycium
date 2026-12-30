---
tool: responsive-preview
name: "Responsive Design Previewer"
classification: utility
subject: "General"
route: /utilities/responsive-preview
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Responsive Design Previewer

## External references

- [MDN iframe reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe) — Documents embedding and sandbox constraints. Sites may prohibit embedding.

- [Chrome Device Mode](https://developer.chrome.com/docs/devtools/device-mode) — **workflow; reviewed 2026-12-27.** Responsive viewport and device presets; label dimensions and clarify iframe limitations versus full device emulation.
- [Responsively App](https://responsively.app/) — **competitive workflow; reviewed 2026-12-27.** Developer-focused responsive preview browser; compare device presets and viewport organization without promising synchronized native browser behavior.

Reference evidence: first-party public documentation or tool page, reviewed 2026-12-27; no account-based testing or source-code/license review for new references. Reference only; no copying or dependencies adopted.

## 2026-12-16 compact utility refinement

Commits addresses with Go rather than navigating on each keystroke. Adds address errors and a bounded viewport rotation action.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.

## 2026-12-27 focused workflow improvements

Invalid transient width/height edits keep the last valid iframe loaded, preserving page state instead of recreating it. The currently supported scope is viewport layout, not full device or network emulation.

Quality dimensions: Reliability, usability. Third-party CSP/frame restrictions cannot be overridden. All processing remains browser-local except the previewed site itself. Candidate deterministic and actual-route browser regression coverage: `dec27-design.test.ts` (model cases) and `e2e/dec27-design.spec.ts`. No score or maturity promotion; integrated verification pending.

Reference review: [Chrome DevTools Device Mode](https://developer.chrome.com/docs/devtools/device-mode/) provides custom dimensions/presets for persistent device iteration. This is a workflow reference, not equivalence: Lycium is a sandboxed iframe, cannot change UA/DPR or bypass framing restrictions. Existing MDN iframe reference remains applicable. No third-party code used.

## 2026-12-30 address intake
Existing Chrome Device Mode and MDN iframe references guide preview address handling. Bare hostnames with explicit numeric ports now normalize to HTTPS instead of being mistaken for unsupported schemes; explicit HTTP(S) and unsafe-scheme/credential checks remain unchanged. No expanded frame access. Deterministic and browser fixtures added; no new dependency.
