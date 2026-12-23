---
tool: batch-renamer
name: "Batch File Renamer"
classification: utility
subject: "General"
route: /utilities/batch-renamer
priority: standard
review_status: reviewed
last_substantive_review: 2026-12-16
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
