---
tool: recipe-studio
name: "Recipe Studio"
classification: utility
subject: "General"
route: /utilities/recipe-studio
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-27
---

# Recipe Studio

## Purpose and users

Browser-local recipe collection.

## External references

- [Tandoor](https://docs.tandoor.dev/)
- [Mealie](https://mealie.io/documentation/getting-started/introduction/)

[Tandoor](https://docs.tandoor.dev/) (competitive, editor and collection search); [Mealie](https://mealie.io/documentation/getting-started/introduction/) (competitive, searchable recipe editor).

Reviewed December 27 via first-party documentation, not live comparative account workflows. Reference coverage remains provisional for advanced tools.

## Open-Source Implementations

[Mealie README](https://github.com/mealie-recipes/mealie/blob/52fa3ab9b9fa6b046458bdaf043882cd3e750f18/README.md), [AGPL-3.0](https://github.com/mealie-recipes/mealie/blob/52fa3ab9b9fa6b046458bdaf043882cd3e750f18/LICENSE). Full Vue and REST server app is reference only because browser-local React editing does not require server deployment or network copyleft; no code reused. Dependency licenses not evaluated because no adoption or code reuse. No new licensing obligation.

## 2026-12-27 reference-guided pass

Edit saved recipes without duplicates, with bounded whole servings; search titles and ingredients. Existing local state formats retained, no external service. Scope: functionality, usability, reliability and privacy. Targeted workflow coverage in `e2e/dec27-root.spec.ts`; exact release verification pending. No maturity promotion.

## Remaining gaps

Recipe scaling, units and collection export need assessment.
