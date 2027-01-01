---
tool: favicon-generator
name: "Favicon Generator"
classification: utility
subject: "General"
route: /utilities/favicon-generator
priority: standard
review_status: cataloged-implementation-review-pending
maturity: unassessed
last_reference_review: 2026-12-27
---

# Favicon Generator

## Purpose and scope

Generate shape-customized PNG and scalable SVG favicons from text or emoji. Source inspection: `FaviconGeneratorUtility.tsx`. Glyph, foreground/background and raster/vector export settings in source; no new browser verification.

## External references

- [favicon.io](https://favicon.io/html-favicon/) — Competitive/workflow; text/emoji generation, ZIP of sizes and copyable HTML declarations; benchmark transparent output, size presets and usable HTML snippets.
- [RealFaviconGenerator](https://realfavicongenerator.net/favicon-checker) — Workflow; checks icon declarations, reachable files and expected dimensions across platform contexts; benchmark platform preview and correct generated-file guidance.

Reviewed 2026-12-27 using first-party documentation or upstream descriptions; no comparative live workflow, current license/dependency audit, or maturity promotion. All entries are references only; no source reuse or dependency adoption.

## Open-Source Implementations

No implementation selected during this metadata-only audit. Reassess existing primitives and revision-pinned open-source candidates with actual repository/dependency licenses before a substantive implementation.

## 2026-12-28 reliability and workflow pass

Existing favicon.io and RealFaviconGenerator references establish glyph and format workflow expectations. Previously blank glyph triggered an SVG exception, and UTF-16 slicing differed between PNG, preview and SVG. Shared normalized grapheme selection now retains composed emoji across exports and preview; blank glyph disables both exports with guidance. Uses existing Intl.Segmenter/browser canvas, no new libraries. Added model tests and actual raster/SVG download browser case; hosted/production verification pending.

## 2027-01-01 glyph fit pass

Existing favicon.io and RealFaviconGenerator references frame favicon readability across sizes. Two wide initials or emoji were rendered at the single-glyph font size and could extend outside the icon. Preview, SVG and PNG use grapheme-count-aware font size, and PNG caps measured text to the icon width. Preserve current shape and composited emoji handling, using existing browser APIs only. Dimensions: usability, visual quality and export reliability. Model tests passed; actual SVG artifact coverage added in jan1-dev.spec.ts, browser/deployment pending. Next: inspect rendered variants on mobile and independently compare platform size requirements; no maturity promotion.
