# Tool Development and Distribution Initiative

Updated: 2026-12-07

This checklist tracks the continuing tool improvement and public distribution work. The earlier 50 utility expansion is complete; reuse the existing 55 utilities and 10 Studios rather than recreating them. Registry counts are the source of truth and may change as tools are added.

## Audit baseline

- [x] Confirmed `UTILITY_REGISTRY` (55 utilities) and `STUDIO_REGISTRY` (10 Studios) are composed into the shared `TOOL_REGISTRY`.
- [x] Confirmed `/tools` is registry-backed and retains filtering and category discovery.
- [x] Found the sitemap listed only a small subset of tool routes; changed it to include every registered tool route.
- [x] Reviewed `docs/tool-development.md`, `docs/tool-backlog.md`, `docs/utility-implementation-checklist.md`, and `docs/study-productivity-expansion-checklist.md` to avoid duplicating prior work.
- [ ] Audit direct route, standalone, Quick Tools, and embedded behavior across all registered tools.
- [ ] Establish registry-backed per-tool development metadata and improvement history without duplicating registry facts.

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

## Remaining initiative tracks

- [ ] Tool audit and prioritized backlog, including maintained reference research for flagship tools.
- [x] Add a safe, explicit new-tab link from the Quick Tools utility view to its standalone route.
- [ ] Audit shared tool shell and tab identity across Studio, utility, and embedded contexts.
- [ ] Tool presentation contexts and agent-friendly operations where they improve real workflows.
- [ ] Public access, metadata, structured discovery, and search indexing for eligible tools.
- [ ] Privacy-conscious usage analysis and sharing workflows.
- [ ] Quality gates: meaningful deterministic checks and actual rendered review for each release batch.
- [ ] Commit coherent, verified batches and update this checklist with evidence.

## Delivery notes

| Date | Batch | Evidence / follow-up |
| --- | --- | --- |
| 2026-12-07 | Public Tools directory and registry sitemap | TypeScript and `git diff --check` pass. Rendered desktop/mobile review completed. Sitemap generated 71 unique URLs. New-tab test passed; landing regression passed for desktop/mobile and both themes (4 cases). |
