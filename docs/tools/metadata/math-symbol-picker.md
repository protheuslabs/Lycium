---
tool: math-symbol-picker
name: "Mathematical Symbol Picker"
classification: utility
subject: "Mathematics"
route: /utilities/math-symbol-picker
priority: standard
review_status: cataloged-implementation-review-pending
last_substantive_review: not-recorded
---

# Mathematical Symbol Picker

## Purpose and users

Search Greek, mathematical, chemistry, and physics symbols to copy. Primary users are learners and educators; confirm any narrower audience during the implementation review.

## Development priority

Standard. This is a provisional initiative priority, not an adoption ranking. Review against user value, frequency, quality gaps, educational importance, distribution potential, reuse, effort, and regression risk.

## External references

- [Unicode code charts](https://www.unicode.org/charts/) — Use authoritative character names/code points and test search, copy, and screen-reader naming rather than relying on glyph appearance alone.

- [Compart Unicode](https://www.compart.com/en/unicode/) — competitive/technical; Searches characters by named categories and code points; improve exact code-point and symbol-name search.
- [SYMBL](https://symbl.cc/) — competitive/visual; Documents categories including math symbols and quick copy; improve keyboard-accessible category navigation and visible copy feedback.

Reference review: 2026-12-27, first-party public descriptions/documentation only; no signed-in, hands-on desktop/mobile, source-license or output verification. New references are reference-only; no code, assets, data or dependencies adopted.

## Verified baseline

- Registered as a utility with a direct route and discoverable metadata in the shared tool catalog.
- Current implementation strengths, user-facing limitations, persistence details, and candidate code changes have not yet been individually audited; do not infer a defect from this pending status.

## Candidate first-pass improvement

After inspecting actual input and result flows, test whether a compact domain/range explanation or worked example would prevent common misinterpretations. This is a review hypothesis, not a known deficiency.

## Review focus and constraints

- **Review focus:** Check boundary cases, keyboard entry, readable notation, and whether an explanation helps validate results.
- **Correctness constraints:** Document domain restrictions, precision/rounding, and treatment of undefined or ill-conditioned inputs.
- **Architecture:** Reuse the current standalone route and Quick Tools utility component; keep public core use independent of authentication where the tool permits.

## Existing test coverage

- `apps/lycium-web/e2e/chemistry-utilities.spec.ts`

Coverage mapping is provisional. A matching path is not proof of complete behavior coverage; inspect the tests and run the relevant subset during a substantive review.

## Improvement history

2026-12-08 — Added recently-used and favorited symbol tracking. Symbols the user selects are added to a Recent tab (capped to 12) and any symbol can be starred as a Favorite from the search grid. Filter buttons (All / Favorites / Recent) and symbol metadata persist to browser-local storage. Verified in Chromium: filter row renders 3 buttons, 46 favorite buttons present, and one starred symbol appears in the Favorites tab.


## Next review

Inspect the actual desktop and mobile tool, light and dark themes, primary interaction, direct route, embedded/Quick Tools presentation when applicable, persistence, accessibility, and existing tests. Choose one bounded improvement only when evidence supports it.

## Competitive refinement candidates — first cycle

These user-supplied proposals are candidates, not verified gaps. Audit the current implementation and workflow before scheduling each change.

- [x] Add recently used and favorited symbols for faster recurring access.

## 2027-01-01 searchable stored symbols

- The existing Compart Unicode reference motivates name/code point navigation. Favorite and recent views previously filtered only glyph text, so searching by the same name used in all-symbol view hid stored results. All three views now share name, glyph and exact U+ or 0x code-point matching; stored results get descriptive accessible labels and matching-empty feedback.
- Model tests pass, and standalone browser regression covers a favorite retrieved by name and U+03A9 and a nonmatch. No new dependency; current limited symbol catalogue retained. Next: assess demand for broader symbol sets. No maturity promotion.
