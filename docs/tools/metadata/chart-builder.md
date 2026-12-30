---
tool: chart-builder
name: "Interactive Chart Builder"
classification: utility
subject: "Data & Analysis"
route: /utilities/chart-builder
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Interactive Chart Builder

## Purpose and users

Create portable charts from local two-column CSV.

## External references

- [Flourish](https://helpcenter.flourish.studio/hc/en-us/articles/8761545383183-Adding-data-to-a-template) (competitive/workflow; first-party page reviewed 2026-12-27, not executed). Assign table columns to visualization templates; guide users through explicit field mapping and chart-type suitability.

- [Datawrapper first chart](https://www.datawrapper.de/docs/how-to-create-your-first-datawrapper-chart)
- [Observable Plot bar mark](https://old.observablehq.com/plot/marks/bar)

[Datawrapper first chart](https://www.datawrapper.de/docs/how-to-create-your-first-datawrapper-chart) (competitive, data preparation and preview); [Observable Plot bar mark](https://old.observablehq.com/plot/marks/bar) (technical workflow, zero-based negative bars).

Reviewed December 27 via first-party documentation, not live comparative account workflows. Reference coverage remains provisional for advanced tools.

## Open-Source Implementations

[Observable Plot bar implementation](https://github.com/observablehq/plot/blob/fddb8ce10b4a7dc459038321178d02ffa53dc2e8/src/marks/bar.js), [ISC license](https://github.com/observablehq/plot/blob/fddb8ce10b4a7dc459038321178d02ffa53dc2e8/LICENSE). Reference-only: established bar/scale architecture but no new chart dependency needed; reused existing Lycium csvJsonModel. No copied code. Dependency licenses not evaluated because no adoption or code reuse. No new licensing obligation.

## 2026-12-27 reference-guided pass

Reuse existing strict CSV parser, including quoted labels; reject invalid/blank numbers rather than silently omitting rows. Plot signed data around correctly scaled zero in bar and line charts with standalone SVG. Existing local state formats retained, no external service. Scope: functionality, usability, reliability and privacy. Targeted workflow coverage in `e2e/dec27-root.spec.ts`; exact release verification pending. No maturity promotion.

## Remaining gaps

Axis labels and large-series readability, multiple series and missing-value policy remain gaps.

## 2026-12-30 reference-guided improvement

- Datawrapper's chart preview and Observable Plot's scale/mark reference (existing dossier) informed visible signed value-axis ticks on bar and line plots rather than an unlabeled baseline. The existing normalized scale stays authoritative for extreme inputs.
- Line series now expose labeled observations and actual point markers, including a centered single observation that previously rendered no meaningful line. SVG export retains annotations. Existing chart CSV and SVG implementation reused; no copied upstream source or dependency.
- Verification: added signed tick and singleton geometry model assertions and standalone browser workflow in `dec30-studios.spec.ts`; integrated runs pending. Remaining: density-aware label placement and series selection; no maturity promotion.
