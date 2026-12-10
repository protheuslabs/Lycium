---
tool: qr-generator
name: "QR Code and Card Generator"
classification: utility
subject: "Study & Teaching"
route: /utilities/qr-generator
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-09
---

# QR Code and Card Generator

## Purpose and users

Creates clean offline SVG and PNG QR codes for URLs, campus club links, Wi-Fi cards, and email prompts with customizable error correction and live WCAG contrast validation.

## External references

- [uqr](https://github.com/unjs/uqr) — Zero-dependency universal MIT QR encoder generating boolean module matrices and SVG output.

## Verified baseline

- Implemented payload escaping and QR generation in `apps/lycium-web/src/components/Utilities/qrGeneratorModel.ts`.
- Reuses `computeContrast` from `colorContrastModel.ts` to warn when custom foreground/background colors drop below scannable contrast thresholds (`4.5:1`).

## Existing test coverage

- `apps/lycium-web/src/components/Utilities/qrGeneratorModel.test.ts`

## Next review

Verify PNG download, SVG scaling, and mobile QR readability in live Chromium.
