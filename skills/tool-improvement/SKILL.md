---
name: tool-improvement
description: "Improve an existing Lycium studio or utility, or evaluate a proposal for one. Use for tool audits, UX and capability improvements, reference research, registry integration, or tool release checks."
---

# Lycium Tool Improvement

Use this workflow for existing or proposed Lycium tools. Check the shared registries and routes before changing code; do not duplicate an existing capability.

## Choose a mode

- **Proposal mode:** audit the current implementation, user journey, dependencies, accessibility, and relevant maintained references. Recommend a focused change with evidence, scope, risks, and verification steps. Do not modify product code.
- **Implementation mode:** implement the requested improvement end to end. A user request to build or fix the capability authorizes this mode. Keep the change within the requested scope and update its checklist or development history.

## Repo workflow

1. Read `docs/tool-development.md`, inspect `STUDIO_REGISTRY`, `UTILITY_REGISTRY`, routes, and related implementations. Reuse Lycium components and tokens; add a dependency only when an existing implementation cannot meet the requirement.
2. For reference research, prefer official product and project sources. Compare behavior, maintenance, compatibility, licensing, and integration cost. Do not copy another product's branding or assume its terms permit reuse.
3. Preserve complete user journeys across standalone routes, Quick Tools, and embedded contexts where applicable. Check keyboard and screen-reader use, mobile layout, light/dark themes, and browser-local persistence.
4. Add deterministic tests for domain behavior and meaningful UI states. Verify registry/direct-route integration and inspect the rendered interface for visual changes. Report checks actually run and any remaining gaps.
5. Update the persistent initiative checklist. Commit only the requested, verified batch; keep unrelated workspace changes out of it.

Keep changes small and user-visible. Do not create generic plugin frameworks or speculative dashboard infrastructure.
