---
tool: text-expander
name: "Text Expander"
classification: utility
subject: "Study & Teaching"
route: /utilities/text-expander
priority: standard
review_status: implementation-audited-partial-browser-review-pending
last_substantive_review: 2026-12-26
---

# Text Expander

## Purpose and users

Save, search, copy, and remove reusable text snippets locally.

## 2026-12-15 scoped refinement

Added JSON library export and collision-safe shortcut generation (a numeric suffix is added when a shortcut is already used). Local writes now wait for saved snippets to hydrate. Refined the search/export bar, snippet cards, and narrow-screen layout.

Verification: targeted ESLint exited 0 with the existing hydration warning; `git diff --check` passed. No tests or rendered browser review were run.

## 2026-12-26 reference workflow pass

Competitive workflow references: [TextExpander snippet editor](https://textexpander.com/learn/using/snippets/create) documents editing the existing record and unique abbreviations; [group import/export](https://textexpander.com/learn/using/importing-and-exporting-snippet-groups) documents bulk portable libraries. [Espanso match basics](https://espanso.org/docs/matches/basics/) documents trigger/replacement records and trigger collisions. Reviewed documentation, not hands-on competitor UI. Lycium lacked both editing saved records and reimporting its exported library. Existing browser-local clipboard utility now edits in place with cancel and exact text whitespace, and imports bounded validated JSON without overwriting existing records; conflict shortcuts are unique, exact duplicates skipped. No system-wide keystroke expansion claimed.

## Open-Source Implementations

[Espanso at 145bba1d5c22f84e656e823b396b0c948b0d38b3](https://github.com/espanso/espanso/tree/145bba1d5c22f84e656e823b396b0c948b0d38b3), reviewed [GPL-3.0 license](https://github.com/espanso/espanso/blob/145bba1d5c22f84e656e823b396b0c948b0d38b3/LICENSE), [match data model](https://github.com/espanso/espanso/blob/145bba1d5c22f84e656e823b396b0c948b0d38b3/espanso-config/src/matches/mod.rs) and config entry point. Reference only; Rust desktop system-wide event architecture is not suitable for this browser-only local library. No source/dep integration; no upstream dependency license obligations inherited. Existing local JSON model, clipboard and download primitives reused.

Acceptance: edit without duplication, exact preserved body, collision-safe non-overwriting import, invalid library atomic rejection. Model and desktop/mobile route verification required; no maturity promotion. Next: explicit local shortcut expansion within a sandboxed text-entry workflow if scope warrants.

## External references

- [TextExpander snippet editor](https://textexpander.com/learn/using/snippets/create)
- [group import/export](https://textexpander.com/learn/using/importing-and-exporting-snippet-groups)
- [Espanso match basics](https://espanso.org/docs/matches/basics/)
- [Espanso at 145bba1d5c22f84e656e823b396b0c948b0d38b3](https://github.com/espanso/espanso/tree/145bba1d5c22f84e656e823b396b0c948b0d38b3)

- [Text Blaze](https://blaze.today/guides/best-practices-for-shortcuts/) — **competitive/workflow, reviewed 2026-12-27 via first-party documentation/public product page.** Shortcut naming, organized folders and searchable snippet assistant; benchmark collision guidance and snippet search without OS-wide automation.

New references are documentation-based, not authenticated or hands-on comparative testing. No code reuse, license determination, or maturity promotion is implied.

## 2026-12-28 improvement pass

Existing TextExpander/Espanso/Text Blaze references support reliable local snippet management. Source reproduced repeated colliding JSON import adding suffix variants, and removal provided no recovery. Preserve collision provenance to make same import idempotent; expose undo for last deletion with collision-safe restoration. Existing model and persistence retained, no new dependency. Tests: textExpanderModel.test.ts and dec28-text.spec.ts. Next: evaluate multi-delete recovery and shortcut expansion; no maturity change.

## 2026-12-31 portable recovery pass

Existing TextExpander group import/export, Text Blaze local workflow and pinned Espanso references reviewed: portable libraries should preserve conflict identity, and users should recover successive accidental deletions. Source and actual scoped Runium MCP tests reproduced loss of imported shortcut provenance in a backup round-trip and absent order-preserving multi-delete undo. Preserve optional validated canonical provenance, make duplicate import idempotent after restore, and add a 20-entry reversible deletion history restoring original positions with collision-safe names. Existing browser-local model and clipboard/download workflow retained; Espanso is reference only (desktop architecture and license review already recorded); no new dependency or code reuse. Unit acceptance in textExpanderModel.test.ts; direct-route cases in e2e/dec31-recovery.spec.ts. Scoped actual public Runium paired companion: three baseline cases failed, three corrected cases passed; exact revision-bound edits and export byte reconciliation plus recovery checkpoint verified. Full locked Lycium build, integration and public release remain separate. Quality dimensions: reliability, function, portability and UX. Next: local-expansion workflow, independent maturity evaluation; no maturity promotion.
