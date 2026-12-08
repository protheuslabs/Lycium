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
2. For work tied to the [Mini-SaaS Product Initiative](../../docs/mini-saas-product-initiative.md), open its stable `TOOL-###` specification before implementation. Follow its overlap decision, dependency, next task, and acceptance criteria. Extend the listed existing utility/studio when directed; do not create a second route solely to make backlog progress.
3. Use the [software discovery source registry](../../docs/software-discovery-sources.md) to find commercial references, free alternatives, user needs, open-source projects, libraries, and models. Directories are discovery leads, not proof. Verify current capabilities, platform support, account/free-tier/paid restrictions, terms, maintenance, and licensing at primary vendor/upstream sources. Put a review date next to time-sensitive evidence. Record source URL, finding, confidence/limitations, and next validation in the tool metadata or `TOOL-###` specification. Mark missing evidence `UNVERIFIED`; do not infer paywalls or permissions, copy branding, or add every discovery to the backlog.
4. Before selecting a neural, media, or document dependency, compare compatibility, maintenance, licensing, model/asset redistribution, download and bundle size, memory, hardware support, and integration cost. Benchmark representative inputs when feasibility depends on performance. Prefer local processing when it is practical; do not introduce a paid provider or recurring service without explicit approval.
5. Preserve complete user journeys across standalone routes, Quick Tools, and embedded contexts where applicable. A utility or studio classification does not prescribe one layout: allow compact, focused popup presentation and denser independent workspace layouts where they fit the task. Reuse logic and state while avoiding unnecessary nested cards and borders. Check keyboard and screen-reader use, mobile layout, light/dark themes, and browser-local persistence.
6. Add deterministic tests for domain behavior and meaningful UI states. Verify registry/direct-route integration and inspect the rendered interface for visual changes. Report checks actually run and any remaining gaps.
7. Update the product specification's status, acceptance evidence, open research, next task, and the persistent initiative checklist. Do not create empty routes or label an unverified product complete. Commit only the requested, verified batch; keep unrelated workspace changes out of it.

## Ongoing improvement loop

Select a bounded candidate from observed user friction, incomplete metadata, source-registry findings, or release evidence. Audit the current journey and one comparable product; state the problem and expected improvement; implement the smallest coherent change; inspect the actual render across relevant contexts, widths, themes, and accessibility; record evidence, remaining limits, and the next candidate. Prioritize severe task blockers, broken or misleading behavior, accessibility, visual/layout friction, then enhancements. Do not redesign the full catalog to satisfy a cadence. Agent-owned routine layout and bounded product decisions are authorized within the request; escalate destructive data changes, recurring paid cost, security/access changes, or materially expanded scope.

Keep changes small and user-visible. Do not create generic plugin frameworks or speculative dashboard infrastructure.
