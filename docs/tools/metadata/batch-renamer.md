---
tool: batch-renamer
name: "Batch File Renamer"
classification: utility
subject: "General"
route: /utilities/batch-renamer
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-30
---

# Batch File Renamer

## 2026-12-16 scoped refinement

- Added incremental file selection, removal and clearing with a 500-file bound.
- Made the preview rows wrap safely on narrow panels.
- TypeScript and targeted ESLint checked. Browser ZIP export remains unverified.

## 2026-12-23 scoped improvement

References reviewed Dec 23: [Microsoft PowerRename](https://learn.microsoft.com/windows/powertoys/powerrename) (workflow reference: independently selectable rename rules and preview); [Bulk Rename Utility numbering manual](https://www.bulkrenameutility.co.uk/Downloads/BRU_Manual.pdf#page=12) (competitive reference: optional sequence and minimum digit padding). Added optional numbering and configurable 1–12 digit zero padding, preserving collision checks and the local ZIP export; duplicate/empty output names are rejected. Next: portable filename length and selection ordering.

Open-Source Implementations (reference-only): [PowerToys 10bd9ff](https://github.com/microsoft/PowerToys/tree/10bd9ffa7bd15a602fdb5b1ef90e24195178046b), [MIT license](https://github.com/microsoft/PowerToys/blob/10bd9ffa7bd15a602fdb5b1ef90e24195178046b/LICENSE) reviewed. PowerRename native Windows module and documented controls are workflow evidence; actual module path at this revision unavailable to the connector, no source or dependency reused. Existing fflate ZIP primitive retained.

Verification: exact refreshed production build/typecheck succeeded, 68 targeted model tests and 30 desktop/mobile browser cases across this and the carried-over batch passed, including dark Quick Tools for selected flows. No maturity or quality score change. Hosted CI and production deployment/behavior verification remain pending.

## External references

- [Advanced Renamer](https://www.advancedrenamer.com/user_guide/batchmode) (competitive; first-party page reviewed 2026-12-27, not executed). Explicit rename/copy/move batch modes; benchmark before/after previews and collision checks while retaining browser-local nondestructive output.

- [Microsoft PowerRename's documented rename workflow](https://learn.microsoft.com/windows/powertoys/powerrename) (competitive reference; first-party instructions observed, Windows UI not executed). It separates case matching from first-versus-all occurrences.
- [Bulk Rename Utility manual](https://www.bulkrenameutility.co.uk/Downloads/BRU_Manual.pdf) remains a secondary competitive reference for rule composition and numbering.

## 2026-12-25 reference parity: literal search controls

- Before: every replacement was case-sensitive and applied to all instances; users could not replace only the first literal match or match inconsistent capitalization. Now both options are independently selectable while existing defaults stay unchanged. A genuine literal (including punctuation) is never interpreted as user-supplied regex or replacement variables; original extension and collision validation stay intact.
- Acceptance: prefix and enumeration off, `Alpha-alpha-alpha.txt`, find `alpha`, replace `X`: exact/all yields `Alpha-X-X.txt`, exact/first `Alpha-X-alpha.txt`, ignore-case/first `X-alpha-alpha.txt`, ignore-case/all `X-X-X.txt`. Preview, actual individual download and ZIP entry use the same plan. Tests cover literal symbols, Unicode case matching and collisions.
- Verification: seven model tests, scoped strict TypeScript, two production-minified component browser cases (Desktop Chrome and Pixel 7) passed including actual file and ZIP contents. Full standalone route and hosted integration/production verification pending; no rating or maturity movement.
- Implementation: retain browser-local File and fflate primitives (no new dependency), using escaped literal matching with a function replacement. Existing PowerToys reference-only review above remains applicable; Windows shell/undo/regex engine is not adopted. Next compare portable filename limits and ordered selection.


## 2026-12-30 scoped workflow refinement

PowerRename and Bulk Rename Utility existing workflow references emphasize preview and portable output. Reject Windows-reserved characters/device names/trailing dot or space and names longer than 255 UTF-8 bytes; NFC collision checking avoids duplicate names on normalization-sensitive extraction. Show archive size limit before export, disable only ZIP while preserving individual Save. Existing fflate primitive retained; no source or package changes. Deterministic model test and dec30-media browser case verify rejection and recovery by removing oversized input. Verification: regression cases added; shared run pending. No maturity promotion.
