# Reusable builder sandbox boundaries

## Audit summary

Molecule Studio currently combines a versioned molecular document, chemistry validation, bond geometry, SVG rendering, viewport state, pointer gestures, history, scoped commands, and workspace chrome. The practice engine already favors serializable interaction contracts and pure validators. Chemistry Core is the authoritative element dataset and must remain the source of element identity and published electron configurations.

## Extracted, domain-independent behavior

- Viewport state and coordinate conversion: pan, zoom, pointer-centered zoom, reset, and fit-to-bounds.
- Typed document history: atomic commits, undo/redo, history limits, reset, and change notifications.
- Workspace-scoped keyboard dispatch that ignores editable controls.
- Configurable workspace chrome: command groups, vertical tool rails, canvas containers, inspectors, status regions, and empty states.
- Shared workspace modes and capability composition. Domain operations still enforce capabilities.

## Deliberately specialized behavior

- Molecule documents, graph connectivity, valence, Lewis electrons, bond geometry, ring fragments, and molecular grading.
- Atomic particle documents, isotope and ion derivation, shell layout, orbital occupancy, Aufbau exceptions, and atomic grading.
- Practice session orchestration and response persistence.

No universal node-and-edge document, plugin framework, rendering engine, or scientific dependency-injection layer is introduced. Shared code abstracts interaction behavior, not scientific meaning.

## Transaction model

Scientific document history is separate from viewport state. Continuous gestures preview locally and commit once on release. Embedded workspaces own their focus and keyboard handlers, preventing commands from leaking between instruments.

## Atom Studio integration contract

Atomic Construction and Electron Configuration consume the same versioned `AtomicDocument`, but remain independently embeddable. Generated orbital state and student-authored orbital state are explicitly distinguished. Pure validators grade scientific state without using visual coordinates. Direct practice-engine rendering is deferred; the serializable document, requirements, and partial-credit result contracts are the integration boundary.
