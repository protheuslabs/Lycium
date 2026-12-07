# Tool Development and Distribution Initiative

Updated: 2026-12-07

This checklist tracks the continuing tool improvement and public distribution work. The earlier 50 utility expansion is complete; reuse the existing 55 utilities and 10 Studios rather than recreating them. Registry counts are the source of truth and may change as tools are added.

## Audit baseline

- [x] Confirmed `UTILITY_REGISTRY` (55 utilities) and `STUDIO_REGISTRY` (10 Studios) are composed into the shared `TOOL_REGISTRY`.
- [x] Confirmed `/tools` is registry-backed and retains filtering and category discovery.
- [x] Found the sitemap listed only a small subset of tool routes; changed it to include every registered tool route.
- [x] Reviewed `docs/tool-development.md`, `docs/tool-backlog.md`, `docs/utility-implementation-checklist.md`, and `docs/study-productivity-expansion-checklist.md` to avoid duplicating prior work.
- [ ] Audit direct route, standalone, Quick Tools, and embedded behavior across all registered tools.
- [x] Establish registry-backed per-tool development metadata for every current tool, without adding it to the runtime bundle; improvement history fields are ready for substantive review entries.
- [x] Verify the static export contains all 10 Studio routes, all 55 utility routes, and the registered native embed routes; the hosted library asset verifier also passed.

## Active batch: Public Tools directory

- [x] Replace generic heading and preference-based four-item quick access with the requested student-focused launch section.
- [x] Add nine popular links using existing registry entries.
- [x] Keep search, filters, featured Studios, and full subject catalog available.
- [x] Generate sitemap entries from the complete shared tool registry.
- [x] Verify route count and sitemap uniqueness: 71 URLs, all unique, with registered Studio and utility routes present.
- [x] Inspect the rendered directory at desktop and mobile widths; the nine launch links, search, featured Studios, and full catalog remain visible and responsive.
- [x] Verify the public landing and no-account wording in both themes; confirm `/tools` and public tool routes load without authentication.
- [x] Add automated desktop and mobile checks for both themes; all four browser cases pass without horizontal overflow.

## Reusable workflow

- [x] Add `skills/tool-improvement/SKILL.md` with proposal-only and implementation modes.
- [x] Validate skill metadata with the skill creator's `quick_validate.py`.
- [x] Apply the workflow to this requested directory improvement and registry/sitemap audit.
- [x] Create one metadata file per registry entry, a compact catalog index, and a checker that detects missing, stale, or orphaned metadata.
- [x] Add official reference starting points and clearly mark per-tool implementation audits/history as pending instead of inventing findings.

## Remaining initiative tracks

- [ ] Tool audit and prioritized backlog, including maintained reference research for flagship tools.
- [ ] Complete the hands-on implementation audit for all 65 tools and replace review hypotheses with evidence-based histories and next steps.
- [x] Add a safe, explicit new-tab link from the Quick Tools utility view to its standalone route.
- [x] Consolidate Open in New Tab into a shared link used by all standalone utility pages, all ten Studios, and the Quick Tools utility view; embedded workspace headers opt out.
- [x] Verify the shared action in rendered Studio and utility pages and add desktop/mobile Playwright checks for destination, secure `rel`, and embedded absence.
- [ ] Audit shared tool shell and tab identity across Studio, utility, and embedded contexts. Initial route inspection confirms standalone utilities use the site `TopBar`, while standalone Studios use `ToolWorkspaceHeader`; embedded usages of shared workspace components need context-aware treatment. A uniform shell is not implemented yet.
- [ ] Tool presentation contexts and agent-friendly operations where they improve real workflows.
- [ ] Public access, metadata, structured discovery, and search indexing for eligible tools.
- [ ] Privacy-conscious usage analysis and sharing workflows.
- [ ] Quality gates: meaningful deterministic checks and actual rendered review for each release batch.
- [ ] Commit coherent, verified batches and update this checklist with evidence.

## Delivery notes

| Date | Batch | Evidence / follow-up |
| --- | --- | --- |
| 2026-12-07 | Public Tools directory and registry sitemap | TypeScript and `git diff --check` pass. Rendered desktop/mobile review completed. Sitemap generated 71 unique URLs. New-tab test passed; landing regression passed for desktop/mobile and both themes (4 cases). |
| 2026-12-07 | Per-tool development metadata baseline | Added 65 tool files and compact index under `docs/tools/metadata`; `pnpm check:tool-metadata` verifies registry parity. Official reference links and review hypotheses are recorded; individual code audits remain open. |
| 2026-12-07 | Static route/export audit | `NEXT_OUTPUT=export NEXT_PUBLIC_LYCIUM_BASE_PATH=/Lycium pnpm --filter @lycium/web build`, `pnpm verify:pages-export`, and `pnpm check:tool-metadata` pass; export verifier found all 10 Studios, 55 utilities, native embeds, and checksum-verified hosted library assets. |
| 2026-12-07 | Shared Open in New Tab action | Shared accessible component is used by utility pages, Quick Tools, and standalone Studio headers. Typecheck passed; 24 Playwright tests passed across desktop/mobile, including target, `rel`, canonical routes, and embedded Atom isolation. Local browser inspection confirmed the action renders in Atom Studio and Ohm’s Law Calculator. |
