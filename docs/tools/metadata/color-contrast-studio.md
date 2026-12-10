---
tool: color-contrast-studio
name: "Color Palette and Contrast Studio"
classification: utility
subject: "Study & Teaching"
route: /utilities/color-contrast-studio
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# Color Palette and Contrast Studio

## Purpose and users

Helps students, creators, and deck authors verify WCAG 2.1 AA/AAA color contrast ratios, generate harmonious color palettes, preview live text contrast, and copy CSS variables cleanly.

## External references

- [W3C WCAG 2.1 Contrast (Minimum)](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html) — Exact relative luminance and contrast-ratio formula and threshold criteria.

## Verified baseline

- Implemented relative luminance, contrast evaluation, and HSL harmony generation in `apps/lycium-web/src/components/Utilities/colorContrastModel.ts`.
- Added interactive color picker, swatch grid, and CSS copy in `apps/lycium-web/src/components/Utilities/ColorContrastUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/colorContrastModel.test.ts`

## Next review

Verify native color inputs and clipboard export across desktop/mobile browsers.
