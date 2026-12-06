import { createBlackboardDocument, createObject, type BlackboardDocument, type BlackboardObject } from "./blackboardModel";

const ink = "#18345a";
const blue = "#316bb5";
const teal = "#168a83";
const red = "#c9535a";

function board(title: string, objects: BlackboardObject[]): BlackboardDocument {
  return { ...createBlackboardDocument(title), settings: { background: "whiteboard", snapToGrid: true, shapeRecognition: false, gridSize: 24 }, objects };
}

function text(id: string, value: string, x: number, y: number, width = 360, fontSize = 26, color = ink) {
  return { ...createObject("text", { x, y, width, height: 54, text: value, id, style: { stroke: color, fontSize, fontWeight: 600 } }), id } as BlackboardObject;
}
function line(id: string, x: number, y: number, dx: number, dy: number, color = ink, type: "line" | "arrow" = "line", width = 3) {
  return { ...createObject(type, { x, y, width: Math.max(1, Math.abs(dx)), height: Math.max(1, Math.abs(dy)), id, points: [{ x: 0, y: 0 }, { x: dx, y: dy }], style: { stroke: color, strokeWidth: width } }), id } as BlackboardObject;
}
function shape(id: string, type: "rectangle" | "ellipse", label: string, x: number, y: number, color = blue, width = 190, height = 90) {
  const container = { ...createObject(type, { x, y, width, height, id, style: { stroke: color, fill: "#eef5fc", strokeWidth: 2 } }), id } as BlackboardObject;
  return [container, text(`${id}-label`, label, x + 16, y + 18, width - 32, 21, ink)];
}

/** Structured documents used to probe the current Blackboard API across disciplines. */
export function createBlackboardAuthoringExperiments() {
  const derivation = board("Progressive derivation", [
    text("d-title", "From a definition to a useful result", 60, 32, 790, 34),
    { ...createObject("equation", { id: "d-eq-1", x: 90, y: 150, width: 400, height: 72, latex: "v = \\frac{\\Delta x}{\\Delta t}", style: { stroke: ink, fontSize: 38 } }), id: "d-eq-1" } as BlackboardObject,
    text("d-note-1", "Average velocity is displacement per elapsed time.", 90, 230, 620, 22),
    { ...createObject("equation", { id: "d-eq-2", x: 90, y: 330, width: 490, height: 72, latex: "\\Delta x = v\\Delta t", style: { stroke: blue, fontSize: 38 } }), id: "d-eq-2" } as BlackboardObject,
    text("d-note-2", "Rearrange to predict displacement for constant velocity.", 90, 410, 700, 22),
  ]);

  const graph = board("Annotated linear graph", [
    text("g-title", "Position changes linearly with time", 40, 24, 700, 32),
    line("g-x-axis", 110, 500, 660, 0, ink, "arrow", 2), line("g-y-axis", 110, 500, 0, -390, ink, "arrow", 2),
    line("g-line", 165, 440, 500, -280, blue, "line", 5),
    line("g-tangent", 280, 380, 210, -118, teal, "line", 3),
    text("g-x-label", "Time (s)", 680, 508, 120, 22), text("g-y-label", "Position (m)", 14, 80, 150, 22),
    text("g-slope", "Slope = velocity", 410, 194, 250, 21, teal),
  ]);

  const bio = board("Cell structure overview", [
    text("b-title", "A cell is an organized system", 40, 22, 700, 32),
    { ...createObject("ellipse", { id: "b-cell", x: 180, y: 145, width: 440, height: 290, style: { stroke: teal, fill: "#eff9f7", strokeWidth: 4 } }), id: "b-cell" } as BlackboardObject,
    { ...createObject("ellipse", { id: "b-nucleus", x: 320, y: 230, width: 150, height: 120, style: { stroke: blue, fill: "#e7effb", strokeWidth: 3 } }), id: "b-nucleus" } as BlackboardObject,
    text("b-nucleus-label", "Nucleus", 345, 267, 112, 22, blue),
    { ...createObject("ellipse", { id: "b-organelle", x: 220, y: 345, width: 72, height: 42, style: { stroke: red, fill: "#fff0ef", strokeWidth: 2 } }), id: "b-organelle" } as BlackboardObject,
    text("b-organelle-label", "Organelle", 66, 340, 130, 22, red), line("b-label-link", 180, 355, 45, 10, red, "arrow", 2),
    text("b-cell-label", "Cell membrane", 640, 175, 180, 22, teal), line("b-cell-link", 635, 198, -35, 15, teal, "arrow", 2),
  ]);

  const process = board("Chemical process", [
    text("p-title", "Reactants rearrange; atoms are conserved", 34, 20, 820, 32),
    text("p-left", "2 H₂ + O₂", 60, 210, 250, 38, blue),
    line("p-arrow", 340, 238, 240, 0, ink, "arrow", 5),
    text("p-right", "2 H₂O", 635, 210, 210, 38, teal),
    text("p-atom-count", "Before: H = 4, O = 2\nAfter: H = 4, O = 2", 315, 330, 340, 24),
  ]);

  const schematic = board("Feedback control schematic", [
    text("e-title", "Closed-loop control", 35, 20, 620, 32),
    ...shape("e-controller", "rectangle", "Controller", 70, 175, blue),
    ...shape("e-system", "rectangle", "Plant", 510, 175, teal),
    ...shape("e-sensor", "rectangle", "Sensor", 300, 390, red, 170, 75),
    line("e-forward", 260, 220, 245, 0, blue, "arrow", 3), text("e-command", "input", 330, 180, 95, 18, blue),
    line("e-output", 700, 220, 125, 0, teal, "arrow", 3), text("e-result", "output", 736, 178, 95, 18, teal),
    line("e-feedback-a", 795, 275, 0, 155, red, "line", 3), line("e-feedback-b", 795, 430, -228, 0, red, "arrow", 3),
    line("e-feedback-c", 300, 430, -120, 0, red, "line", 3), line("e-feedback-d", 180, 430, 0, -152, red, "arrow", 3),
  ]);

  const flowchart = board("Evidence-based decision flow", [
    text("f-title", "Choose a justified next step", 32, 18, 740, 32),
    ...shape("f-observe", "rectangle", "Observe a result", 285, 100, blue, 230, 82),
    ...shape("f-evidence", "ellipse", "Evidence sufficient?", 285, 250, teal, 230, 100),
    ...shape("f-gather", "rectangle", "Gather more evidence", 40, 440, red, 250, 82),
    ...shape("f-conclude", "rectangle", "State a conclusion", 500, 440, teal, 250, 82),
    line("f-down", 400, 184, 0, 66, ink, "arrow", 3),
    line("f-left", 285, 300, -120, 0, red, "arrow", 3), text("f-no", "No", 193, 265, 60, 18, red),
    line("f-right", 515, 300, 118, 0, teal, "arrow", 3), text("f-yes", "Yes", 540, 265, 60, 18, teal),
    line("f-gather-return-a", 165, 440, 0, -290, red, "line", 2), line("f-gather-return-b", 165, 150, 120, 0, red, "arrow", 2),
  ]);

  return { derivation, graph, bio, process, schematic, flowchart };
}
