---
tool: color-contrast-studio
name: "Color Palette and Contrast Studio"
classification: utility
subject: "Study & Teaching"
route: /utilities/color-contrast-studio
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-16
---

# Color Palette and Contrast Studio

## Purpose and users

Helps students, creators, and deck authors verify WCAG 2.1 AA/AAA color contrast ratios, generate harmonious color palettes, preview live text contrast, and copy CSS variables cleanly.

## External references

- [W3C WCAG 2.1 Contrast (Minimum)](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html) — Exact relative luminance and contrast-ratio formula and threshold criteria.

- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/) (direct benchmark, 2026-12-14): checks valid foreground/background inputs and reports normal and large text separately at both AA and AAA. Preserve the existing local palette generator; report both AAA results instead of only normal text.
- [W3C Contrast Enhanced](https://www.w3.org/WAI/WCAG22/Understanding/contrast-enhanced.html) (technical standard, 2026-12-14): 7:1 for normal text and 4.5:1 for large text; reuse the existing contrast model, which already calculates both boundaries.
- [Machado, Oliveira & Fernandes (2009), A Physiologically-based Model for Simulation of Color Vision Deficiency](https://doi.org/10.1109/TVCG.2009.113) — scientific reference for linear-RGB dichromacy simulation matrices. Lycium uses a bounded matrix-based approximation; this is not a medical or accessibility conformance assessment.

## Verified baseline

- Implemented relative luminance, contrast evaluation, and HSL harmony generation in `apps/lycium-web/src/components/Utilities/colorContrastModel.ts`.
- Added interactive color picker, swatch grid, and CSS copy in `apps/lycium-web/src/components/Utilities/ColorContrastUtility.tsx`.

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/colorContrastModel.test.ts`

## Next review

Extend the preview to user-selected images only if it can remain local and preserve contrast results for original source colors. Verify native color inputs and clipboard export across desktop/mobile browsers.


## Improvement history

- **2026-12-14:** Invalid/incomplete hex no longer silently reports default-color compliance or exports CSS. Validation identifies the affected field; valid shorthand recovers the preview and export. The result now distinguishes normal-text and large-text AAA. Added browser cases for invalid input, recovery, and a 5.74:1 pair that passes only large-text AAA. No new dependencies or WCAG scope expansion.
- **2026-12-16:** Added selectable Normal, Protan, Deutan, Tritan, and Grayscale previews for sample text/background and generated palette swatches using the dichromacy matrices described by Machado et al. (2009) in linear RGB. WCAG status cards continue to evaluate the original colors and now expose AAA large-text status. This is a visual approximation, does not transform uploaded images, and must not be used as an accessibility verdict. Model and browser regression coverage was added; desktop rendering was visually inspected locally and mobile behavior is covered by Chromium mobile tests.

## 2026-12-15 scoped refinement

WCAG AA normal, AA large, and AAA normal outcomes now have individual status cards with their thresholds, alongside a more prominent live preview. Palette swatches can be applied as the foreground or copied individually, and the full contrast result can be copied as a concise report. Existing WCAG calculation and palette generation remain the source of truth.

Verification: targeted ESLint exited 0 with the existing local-storage hydration warning in Subscription Budget; `git diff --check` passed. Browser rendering and clipboard interaction have not been reviewed. Main's invalid-hex validation behavior is preserved.
