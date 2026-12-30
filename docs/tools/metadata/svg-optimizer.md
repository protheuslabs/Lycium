---
tool: svg-optimizer
name: "SVG Optimizer & Favicon"
classification: utility
subject: "General"
route: /utilities/svg-optimizer
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-30
---

# SVG Optimizer

## 2026-12-16 scoped refinement

- Validate SVG XML and remove comments conservatively while retaining license comments and text whitespace.
- Added responsive source/output panels, local SVG import and 64px PNG favicon export.
- Targeted ESLint passed. The full TypeScript check was stopped under resource contention. Browser rendering remains unverified.

## Open-Source Implementations

[SVGO](https://github.com/svg/svgo), package metadata 4.1.0, browser export dist/svgo.browser.js and plugin-based optimizer, [MIT license](https://github.com/svg/svgo/blob/main/LICENSE) requires preserving copyright/license on redistribution. Reference only, not a dependency; current improvement is PNG sizing, not general optimization. Dependency terms/security and browser bundle would need assessment before adoption.

## 2026-12-26 favicon pass

Export PNG sizes 16, 32, 64 (existing default), 180, 192, and 512. Non-square SVGs are centered and fitted with transparent padding rather than stretched into square output. Test validates filename, PNG dimensions and corner/center alpha pixels. General optimization still intentionally conservative.

## External references

- [Adobe Illustrator](https://www.adobe.com/products/illustrator.html) — **documentation reference, reviewed 2026-12-28.** vector workflow reference for reviewing SVG artwork before export. Compare export settings and visual fidelity.

- [PixelTools SVG Optimizer](https://pixeltools.io/svg-optimizer) — competitive/visual reference (reviewed 2026-12-27, first-party documentation/product description; no hands-on parity claim). Compare original and optimized rendered SVGs and exact sizes; distinguish safe optimization retaining identifiers and viewBox from aggressive mode.

- [SVGOMG](https://jakearchibald.github.io/svgomg/) — competing minifier interface (reviewed 2026-12-26) lists explicit optimization controls and byte comparison; browser interface observed through accessible page text, not hands-on export.
- [RealFaviconGenerator](https://realfavicongenerator.net/) — competitive workflow benchmark (reviewed 2026-12-26), documents platform-specific icon outputs and size requirements. Opportunity: offer common PNG sizes without distorting non-square artwork.
- [SVGO](https://github.com/svg/svgo) — technical implementation reference (reviewed 2026-12-26); plugin-based conservative optimization, see reviewed upstream details above. Reference only.


## 2026-12-30 scoped workflow refinement

Existing SVGOMG and SVGO reference review supports bounded conservative optimization with explicit output state. Pasted SVG now has the same 1 MiB ceiling as uploaded SVG; oversize source clears output and disables export. Late file reads cannot replace newer typed input, another import, or the selected optimized source. Browser test mocks only pending File.text(), verifies real DOM parser output and oversize export blocking. No dependencies, source copying or claims of minifier parity. Verification: regression cases added; shared run pending. No maturity promotion.
