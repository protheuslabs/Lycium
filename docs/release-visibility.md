# Release visibility

Lycium uses `apps/lycium-web/src/releaseVisibility.ts` as the shared TypeScript contract and discovery filter for subsystem maturity. Supported statuses are `Internal`, `Experimental`, `Preview`, `Production`, and `Flagship`. Public discovery includes classified `Production` and `Flagship` items. Status is separate from the optional `qualityProfile` field; a later release policy may require both a status and a defined quality profile.

## Current rollout

The subsystem registry is intentionally unclassified until each area receives a maturity review. During this rollout, entries without a status preserve their existing visibility so the public navigation and discovery defaults do not change. After review, add a registry entry for the subsystem. Its direct route and implementation remain available regardless of whether discovery surfaces include it. Hiding a link is not access control.

## Developer and preview visibility

Set `NEXT_PUBLIC_LYCIUM_RELEASE_VISIBILITY=all` for local development or an access-controlled preview deployment. This centralized setting makes all known subsystem statuses visible through the shared filter. Do not enable it on a public deployment: it is client-visible configuration, not authorization. Remove/reset it to use public rules.

The shared filter is used by the desktop and mobile navigation, homepage ecosystem links and shortcuts, Tools directory, and Quick Tools discovery. Add new public discovery surfaces through `filterReleaseVisible` or `isReleaseVisible`; do not duplicate status checks in components or CSS. Route handlers must continue to enforce any real authorization independently.

## Classification and promotion

When reviewing a subsystem, set its `status` in `SUBSYSTEM_RELEASE_METADATA` using its stable subsystem ID. Keep a short rationale and evidence in the relevant subsystem documentation. Internal, Experimental, and Preview items are hidden from public discovery; Production and Flagship items are shown. Direct links remain functional.

Routine autonomous improvement agents may recommend a status change and provide evidence, but must not change a subsystem to `Production` or `Flagship`. Promotion requires an explicit human review. Agents may update ordinary implementation and quality-profile evidence without changing release status. Quality scores do not automatically promote or demote a subsystem.
