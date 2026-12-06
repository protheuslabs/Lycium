# Native presentation transitions

Slideshow keeps the presentation-wide navigation and resolves slide states. The application owning a visual state performs any transition. In playback, the slide SVG no longer remounts at every navigation step. A `slide-application` is keyed by its persistent `lineageId`, so adjacent states with the same lineage keep the same native iframe alive.

The typed same-origin embed protocol adds `transition-to` for Atom Studio and Blackboard. It carries a complete target config and bounded transition identifier. The embedded route validates the complete target document before applying it; permission state is not part of the message and cannot be escalated by a transition. Other applications continue to receive immediate initialization/fallback behavior.

## Current native behavior

- Atom Studio commits the validated target through its document history. Its particle renderer moves particles to target positions, reveals additions, and briefly fades particles absent from the target. A short-lived prior-state layer is visual only; the persisted document is the exact target.
- Blackboard's chrome-free embed renderer uses the same `BlackboardObjectView` as the editor. New ordered strokes animate along their authored path; other newly introduced objects use a short reveal. Unchanged objects retain stable IDs. Existing objects removed from the target disappear immediately.
- `prefers-reduced-motion` disables the reveal animations. Skips transition directly to the selected endpoint. An interrupted animation is replaced by the next validated endpoint, and backward navigation uses the same state transition in reverse direction where the object diff permits it.
- Blackboard in a presentation is read-only. Learner interaction and assistance permissions remain constrained by the existing parent/child intersection. This first pass does not persist learner edits into the authored deck.

## Authoring pattern

1. Add an Atom Studio or Blackboard application to an instructional slide.
2. Duplicate the slide for the next visual step.
3. Preserve the app object's `lineageId` and unchanged document object IDs; use a fresh slide-instance ID.
4. Update the native document to its next valid endpoint. For Blackboard, add ordered strokes, labels, equations, or connectors. For Atom Studio, provide a complete schema-valid atom document.
5. Keep slide notes focused on the reasoning the visual change demonstrates. Use transition only when it clarifies that reasoning.

Focused Playwright coverage verified a new Blackboard stroke draws and settles in the target document and that Atom Studio reaches the exact oxygen state without replacing its iframe. These are local browser tests, not a deployed-site verification.
