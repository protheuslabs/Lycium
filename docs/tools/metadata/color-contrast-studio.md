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

- [Figma design system](https://help.figma.com/hc/en-us/articles/14548865734679-Lesson-3-Build-your-design-system) (visual/workflow; first-party page reviewed 2026-12-27, not executed). Reusable styles organize color tokens; consider saving and naming inspected foreground/background pairs, not a substitute for WCAG checks.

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

## 2026-12-25 reference-backed improvement

- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/) (existing benchmark) separates graphical/UI component contrast from text and reports the 3:1 threshold. [Vispero Colour Contrast Analyser](https://vispero.com/colour-contrast-analyser/) (desktop workflow reference) is a dedicated color-contrast checker for comparing two colors against WCAG. [WCAG 2.2 SC 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) is the technical standard.
- The previously text-only WCAG cards and copied report now explicitly distinguish AA non-text objects/controls. The calculation uses the existing unrounded original-color ratio and includes every displayed threshold in the report. The interface clarifies that evaluating the selected pair cannot certify all adjacent colors/states.
- Evidence: first-party reference pages/documentation reviewed; desktop competitor was not installed. Scoped production-mode Chromium desktop and Pixel 7 cases in `e2e/dec25-media-parity.spec.ts` passed a pair that passes non-text but fails normal text; a failing pair, invalid input, and original-color result under simulated vision were also exercised. Existing contrast model tests passed. Full app/hosted browser and production checks remain pending.

## 2026-12-31 scoped refinement

- WebAIM/WCAG benchmark: failing normal-text pairs now offer a clearly labelled nearby passing AA tint/shade, without replacing the user's selected color until requested; this is not a globally optimal color or an accessibility certification. Harmony's zero-degree swatch now preserves the exact input rather than round-tripping through rounded HSL.
- Existing standards and workflow references adequately cover this local color math. Retained deterministic internal implementation; no copied source or dependency changes.
- Focused deterministic tests verify passing suggested pairs, no suggestion for passing pairs, original input color preservation; new direct-route browser scenario awaits shared production-export verification. No maturity or parity promotion.
