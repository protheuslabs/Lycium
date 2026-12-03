# Lycium tool development

Lycium distinguishes **studios** from **utilities** in the shared tool registry.

- A **studio** is a full workspace for sustained, domain-specific work (for example, Molecule Studio or Orvane). It owns its document model, editing surface, and workflow.
- A **utility** is a focused tool for a short task (for example, a calculator, converter, or element lookup). Utilities should open in the Quick Tools launcher without navigating away, and also have a standalone route for deeper use, direct links, and embedding.

## Adding a utility

1. Implement the reusable interaction as a small React component in `apps/lycium-web/src/components/Utilities/`. Keep its deterministic domain logic in a UI-independent module and add focused unit tests.
2. Register it once in `utilityRegistry.tsx`: stable ID, title, concise description, subject, standalone route, icon, component, and any relevant studio recommendations.
3. Add the utility ID and `utilityStaticParams` support to the shared standalone utility route. The GitHub Pages export verifier reads the registry and checks that every registered utility has an exported route.
4. Add or update its representation in the Tools directory through `toolRegistry.ts`; the directory consumes registry entries rather than maintaining a second utility list.
5. Ensure the component works both inside the constrained Quick Tools popover and on the standalone page. Use existing Lycium design tokens, keyboard-accessible controls, visible validation, and responsive layouts.
6. Persist only user preferences and lightweight usage information in browser storage. Keep calculations local and deterministic, and do not persist sensitive input values by default.

The utility registry is the source of truth for IDs, standalone routes, launcher content, recommendations, and utility classification. Avoid adding one-off launcher lists or a generalized plugin system. Promote a utility to a studio only when it needs a durable domain document or a substantial editing workflow.
