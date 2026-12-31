---
tool: design-helpers
name: "Aspect Ratio & CSS Shadow Studio"
classification: utility
subject: "General"
route: /utilities/design-helpers
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-16
---

# Aspect Ratio & CSS Shadow Studio

## External references

- [Adobe Express Resize](https://helpx.adobe.com/express/web/image-creation-and-editing/edit-images/resize-image.html) (competitive; first-party page reviewed 2026-12-27, not executed). Presets and custom pixel dimensions are explicit; compare synchronized aspect-ratio and width/height entries.
- [CSS Generator box shadow](https://cssgenerator.org/box-shadow-css-generator.html) (competitive; first-party page reviewed 2026-12-27, not executed). Live shadow preview and CSS copy; compare direct offset/blur/spread controls and copy-ready code.

- [MDN box-shadow](https://developer.mozilla.org/en-US/docs/Web/CSS/box-shadow) — Documents CSS shadow offsets, blur, spread and color.

## 2026-12-16 compact utility refinement

Adds ratio presets and shadow color, spread and offset controls with matching CSS output.

Verification covers targeted automated checks and TypeScript. Terminal filesystem operations and pricing zero-churn behavior were checked in the local browser. Other visual interactions remain unverified.

## 2026-12-25 reference-backed improvement

- [Aspect Ratio Calculator](https://aspectratiocalculator.com/) and [Calculator.net Ratio Calculator](https://www.calculator.net/ratio-calculator.html) (calculation workflow references) solve missing dimensions from a fixed ratio. Prior Lycium reported the ratio but could not solve an edited dimension automatically. A two-way optional aspect lock now establishes the current ratio; width or height edits calculate the other rounded pixel dimension, and presets update the locked ratio. Bounds remain 1–100,000 px.
- [CSSmatic Box Shadow Generator](https://cssmatic.com/box-shadow) (interaction benchmark) documents independent X/Y offsets and inset shadows. Prior Lycium hardcoded X to zero and supported only an outer shadow; it now exposes a signed horizontal offset plus inset toggle, with one generated value used by both live preview and copyable CSS.
- Reused the existing controlled fields, arithmetic, and CSS preview, no new runtime or code fork. Single shadow only; stacked shadows remain outside this change.
- Evidence: reference pages and their documentation reviewed; competitor interactions were not run. Scoped production-mode Chromium desktop and Pixel 7 browser cases in `e2e/dec25-media-parity.spec.ts` passed two-way scaling, switching presets, unlocking, and matched computed shadow preview/CSS. Full app/hosted browser and production checks remain pending.

## 2026-12-28 reliability and workflow pass

Existing CSS Generator/CSSmatic and MDN references cover direct shadow controls. Old opacity slider only allowed 0.02–0.6, blocking fully transparent and opaque shadows; range now includes 0–1. Clipboard acknowledgement now belongs to the exact copied CSS, and clipboard failures offer manual field copying rather than silent failure. Existing controls and CSS remain; no new dependencies. Added browser endpoint workflow; hosted/production verification pending.


## 2026-12-31 workflow refinements

Existing Adobe Express dimension workflow and MDN CSS reference patterns lead to reusable reduced aspect-ratio CSS output synchronized with actual dimensions, presets and edits. Include copy and manual fallback using the existing clipboard flow. Browser case checks default, preset, and edited ratios; production verification pending. Remaining gap: exact visual scale preview and further CSS design controls. No maturity promotion or competitor parity claim.
