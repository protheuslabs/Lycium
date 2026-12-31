---
tool: wardrobe-planner
name: "Wardrobe Planner"
classification: utility
subject: "General"
route: /utilities/wardrobe-planner
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-31
---

# Wardrobe Planner

## Purpose and users

Browser-local closet inventory.

## External references

- [GetWardrobe editing](https://help.getwardrobe.com/latest/items/edit-items/)
- [filters](https://help.getwardrobe.com/latest/items/use-filters/)
- [Libre Closet](https://github.com/Lazztech/Libre-Closet)

[GetWardrobe editing](https://help.getwardrobe.com/latest/items/edit-items/) and [filters](https://help.getwardrobe.com/latest/items/use-filters/) (workflow/competitive; distinct editing and filtering controls); [Libre Closet](https://github.com/Lazztech/Libre-Closet) (competitive, offline-ready photo catalog).

Reviewed December 27 via first-party documentation, not live comparative account workflows. Reference coverage remains provisional for advanced tools.

## Open-Source Implementations

[Libre Closet README](https://github.com/Lazztech/Libre-Closet/blob/2483967ff99057eeaf2416e1aa96896a511f3512/README.md), [AGPL-3.0](https://github.com/Lazztech/Libre-Closet/blob/2483967ff99057eeaf2416e1aa96896a511f3512/LICENSE). Server-backed media storage and network copyleft make adoption disproportionate for local text records; reference only, no code or dependencies reused. Dependency licenses not evaluated because no adoption or code reuse. No new licensing obligation.

## 2026-12-27 reference-guided pass

Edit stored garments without deleting/recreating them, and filter by name, category and season (all-season garments included). Existing local state formats retained, no external service. Scope: functionality, usability, reliability and privacy. Targeted workflow coverage in `e2e/dec27-root.spec.ts`; exact release verification pending. No maturity promotion.

## Remaining gaps

Full outfit composition and photo inventory remain gaps.

## 2026-12-31 Filtered wardrobe portability and reversible removal

GetWardrobe item-filter and editing references and pinned Libre Closet reference described above are adequate (3). The matching-items CSV saves the currently filtered name/category/season inventory, preserves embedded quotes and neutralizes spreadsheet formula prefixes. A same-session recovery action retains deleted items' original position, identity, attributes, and unaffected later additions. Reused internal localListUndo model; original local CSV helper, no third-party code, dependency or license change. Libre Closet remains reference-only because server-backed infrastructure is disproportionate. Next: outfit composition and photographs remain missing.

Verification: source inspection and focused internal model regressions in `apps/lycium-web/src/components/Utilities/dec31LifeModel.test.ts` and `localListUndo.test.ts` (7 tests passing locally in the combined slice). Dedicated direct-route acceptance in `apps/lycium-web/e2e/dec31-life.spec.ts`; combined desktop/mobile browser checks and deployment verification pending. No maturity promotion or production claim.
