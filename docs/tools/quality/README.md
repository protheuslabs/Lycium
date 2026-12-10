# Lycium Tool Quality Profiles

This directory stores persistent, structured quality profiles (`<tool-id>.json`) for every registered tool in `STUDIO_REGISTRY` and `UTILITY_REGISTRY`.

## Separation of Concerns

- **Static tool definitions & competitive references** remain in `apps/lycium-web/src/components/Tools/toolRegistry.ts`, `apps/lycium-web/src/components/Utilities/utilityRegistry.tsx`, and `docs/tools/metadata/<tool-id>.md`.
- **Dynamic evaluation records & findings** live here in `docs/tools/quality/<tool-id>.json`, linked back via `referenceDoc` (`docs/tools/metadata/<tool-id>.md`) without duplicating competitive reference records.

## Standardized Quality Dimensions (0–100)

| Dimension | Focus |
| --- | --- |
| `functionality` | Core task completeness, mathematical/domain correctness, edge-case handling |
| `competitive_parity` | Capability & workflow depth relative to references in `docs/tools/metadata/<id>.md` |
| `visual_design` | Layout hierarchy, typography, contrast, and token consistency (light & dark) |
| `usability` | Discoverability, clear feedback, error recovery, and minimal friction |
| `reliability` | Crash/error resilience, cancellation, persistence safety, and state integrity |
| `performance` | Load time, bundle/worker laziness, responsiveness under large inputs |
| `accessibility` | Keyboard navigation, ARIA labels/roles, focus management, reduced motion |
| `responsiveness` | Desktop, tablet, mobile (`375px`), and Quick Tools popover fit without overflow |
| `interoperability` | Portable export/import, shared primitives (`docs/shared-primitives.md`), handoffs |
| `agent_compatibility` | Deterministic pure models, clean state/commands, and inspectable outputs |

## Tier Applicability & Default Weights

Weights are configurable per evaluation and normalized across applicable dimensions (`applicable: true`):

| Tier | Typical Scope | Higher-Weighted Dimensions | Often Non-Applicable |
| --- | --- | --- | --- |
| `simple-utility` | Single-purpose calculators, converters | `functionality`, `usability`, `accessibility`, `responsiveness` | `agent_compatibility` (unless scripted) |
| `advanced-utility` | Multi-step editors, charts, planners | `functionality`, `usability`, `reliability`, `responsiveness`, `interoperability` | — |
| `studio` | Full domain workspaces | All 10 dimensions | — |
| `flagship-studio` | Core flagship Studios | All 10 dimensions (strict `competitive_parity` & `performance`) | — |

## Autonomous Evaluation & Development Workflow

1. **Independent Evaluator Agent:** Inspects rendered UI, tests, benchmarks, and competitive references; writes `current` snapshot (`evaluatedAt`, `evaluator`, `confidence`, `rubricVersion`, `commitSha`, `toolVersion`, `overallScore`, per-dimension `score` & `evidence`), appends prior snapshots to `history`, and opens structured `findings` (`id`, `severity`, `effort`, `affectedDimensions`, `status: "open"`).
2. **Development Agent:** Reads open `findings` to prioritize work. After implementing a fix, the development agent may update a finding's `status` to `"resolved"` (with `resolvedInCommit`), `"deferred"`, or `"rejected"`, **but must not directly increase `current.overallScore` or `dimensions[*].score`**.
3. **Re-verification:** Score changes are established only by a subsequent independent evaluation pass.
