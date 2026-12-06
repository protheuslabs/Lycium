# Blackboard authoring experiments

The six structured examples in `blackboardAuthoringExperiments.ts` exercise a derivation, annotated graph, biological diagram, process explanation, engineering schematic, and concept flowchart through the current document model and native SVG renderer. They use Blackboard objects, not generated raster art.

## Findings

- The API already supports stable object IDs, ordered stroke points, equations, shapes, arrows, grouping, bounds, alignment, and distribution. These examples did not justify adding a second diagram language or more low-level commands.
- Document revisions can be authored progressively by copying a prior document and retaining IDs for unchanged objects; append new arrows, labels, or strokes with new IDs. `layer` controls draw order. Stroke points are ordered, so a later player can reveal a stroke by path length without changing its authored geometry.
- The useful friction is composition: the API exposes coordinates but no named relative anchors. For these hand-sized examples, aligning title and diagram objects around a shared coordinate frame is manageable; the next pass should add reusable layout helpers only if a real authoring run shows repeated placement errors.
- Blackboard currently stores strokes but not timestamps or edit-operation history. Do not infer temporal drawing information from object array order after later edits.
- This is a deterministic API/rendering experiment, not a live model-generation evaluation. It measures document validity and SVG output, but not author reliability, token cost, or visual quality across agent runs.

## Progressive authoring pattern

1. Create the first `BlackboardDocument` with meaningful stable IDs.
2. Clone it for the next instructional state.
3. Keep IDs unchanged for retained objects; update only an object whose visual meaning changes.
4. Add the next equation, connector, annotation, or ordered stroke with a new ID and appropriate layer.
5. Validate with `parseBlackboard` and inspect `exportBlackboardSvg` before using the state as a slide artifact.

The experiment fixtures are regression examples, not publication-ready course diagrams. Their coordinates and wording should be reviewed in context before reuse.
