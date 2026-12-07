# Native application embedding

Lycium embeds supported applications through a literal iframe. A single `NativeApplicationEmbed` host is used from course content and Slideshow slide objects; the route adapter mounts the existing Periodic Table, Atom Studio, or Slideshow component without the site navigation shell.

## Routes and sizing

The static routes are generated from the `EMBED_APPLICATIONS` registry:

- `/embed/periodic-table/` — 1440 × 900 logical viewport
- `/embed/atom-studio/` — 1280 × 820 logical viewport
- `/embed/slideshow/` — 1280 × 980 logical viewport

The host keeps the iframe's CSS viewport at those logical dimensions and uniformly scales the whole frame into its allocated bounds. This preserves app breakpoints, typography, control geometry, and coordinate mapping. With no explicit height, the host derives the frame ratio from the registry. With an explicit height, it uses the largest centered uniform scale that fits both dimensions. The iframe itself handles pointer coordinate remapping after CSS transforms.

## Configuration and messages

Protocol version 1 supports `initialize`, `reset`, and `get-state` from the host; the child sends `ready`, bounded `state`, and optional `completed` messages. Payloads are JSON-only and size-limited. The parent window source, iframe source, origin, protocol, and application ID are checked. State is sent only to the embedding parent and is not stored by the public route.

Interaction and assistance permissions are intersected at every nesting boundary. A child cannot restore a permission denied by its parent. Slideshow slide applications are limited to Periodic Table and Atom Studio, preventing recursive Slideshow composition. Only the active presentation slide mounts its application frames; slide previews use a static application card.

Embedding permissions are mode-specific while sharing one Slideshow document: authoring enables document and tool configuration, live presentation may operate embedded applications within parent permissions, and learner lecture playback forces embedded interaction and assistance off. The playback frame intercepts pointer and wheel input so tools cannot capture lecture-player or page gestures. Assignments and standalone tool routes retain their own permission contracts.

For learner playback, Slideshow scenes and conventional video are media backends behind one virtual-video experience. The native embedding host is a renderer for authored visual states, not a learner-facing application. Playback controls, timeline, captions, transcript, fullscreen, seeking, and speed belong to the existing course Lecture Player. See [unified lecture playback](unified-lecture-playback.md) for the shared timing and acceptance contract.

Embed routes do not load the authenticated course/session providers or read saved private documents. A host must pass an explicitly public, validated snapshot as initial configuration. Published course Slideshow snapshots are stored with their course revision; browser-local drafts are not used to satisfy a public course reference.

## Public embedding

The Periodic Table route works without a Lycium account. A small public query option selects up to three valid element symbols. This example uses the GitHub Pages base path and a 16:10 viewport ratio:

```html
<iframe
  src="https://protheuslabs.github.io/Lycium/embed/periodic-table/?element=Cl"
  title="Interactive Periodic Table"
  width="960"
  height="600"
  loading="lazy"
  allow="fullscreen"
  referrerpolicy="strict-origin-when-cross-origin"
></iframe>
```

The route can be opened directly or composed by Lycium's shared iframe host. Cross-origin resizing is not required for the initial static embed; use the documented aspect ratio or provide explicit frame dimensions. The host and child use the shared protocol for internal state communication. No grade reporting, authentication, private records, or third-party synchronization is exposed.

## Slide-first course artifacts

A course section can pin a Slideshow document using a `presentationRef`, revision, and immutable `presentationDocument` snapshot. During section fill, the backend validates the supported document and embedded application allowlist, then derives a SHA-256 content reference and revision 1. The snapshot is carried with the generated course version. Later edits produce a distinct content reference and cannot change an already published course revision.

New course lectures should use Slideshow as the primary instructional format where it serves the learning objective. Slide notes are the learner-facing script/transcript. A tool demonstration can be a `slide-application` object. Use a separate `toolActivity` for learner practice or assignments. Utilities remain available through Quick Tools.

## Current limitations

- The public route supports Periodic Table, Atom Studio, and Slideshow. Nested slide applications currently support only Periodic Table and Atom Studio.
- Query configuration is intentionally small. It does not load private files, account data, saved work, or learner progress.
- The embedding protocol is scoped to same-origin Lycium hosts and public cross-origin embedding. It does not implement external authentication or grade transfer.
- Slideshow thumbnails use a generic static preview for a live application object.
- Full-generation prompts and deterministic section-fill validation support snapshot authoring; real model-authored slide production still requires a configured inference provider and live verification.
