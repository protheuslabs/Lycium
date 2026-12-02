import { elements } from "../../chemistry-core/elements";
import { exportBlackboardSvg } from "../Blackboard/blackboardExport";
import { parseBlackboard, type BlackboardDocument } from "../Blackboard/blackboardModel";

const familyColors: Record<string, string> = {
  nonmetal: "#9bcfae", "alkali-metal": "#e99c9c", "alkaline-earth": "#efc78e",
  "transition-metal": "#9fc4e5", "post-transition-metal": "#bcc8d4", metalloid: "#c6d69a",
  halogen: "#82cec7", "noble-gas": "#c4ace4", lanthanide: "#d5b6ca", actinide: "#c99fb6",
};

/** Compact SVG capture sourced from the same Chemistry Core records used by PeriodicTable. */
export function periodicTableSvg() {
  const cell = 42, gap = 4, left = 12, top = 12, width = left * 2 + 18 * cell + 17 * gap, height = 7 * cell + 6 * gap + 3 * cell + 2 * gap + top * 2;
  const tiles = elements.map(element => {
    const x = left + (element.column - 1) * (cell + gap), y = top + (element.row - 1) * (cell + gap);
    return `<g><rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${familyColors[element.family] ?? "#dbeafe"}" stroke="#64748b" stroke-opacity=".28"/><text x="${x + 4}" y="${y + 10}" font-size="7" font-weight="700" fill="#172033">${element.atomicNumber}</text><text x="${x + cell / 2}" y="${y + 27}" text-anchor="middle" font-size="17" font-weight="700" fill="#172033">${element.symbol}</text><text x="${x + cell / 2}" y="${y + 37}" text-anchor="middle" font-size="6" fill="#172033">${element.atomicWeight.display}</text></g>`;
  }).join("");
  return { title: "Periodic Table", width, height, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${tiles}</svg>`, sourceDocument: { schema: "chemistry-core-elements-v1", elementCount: elements.length } };
}

export function blackboardVisual(document: unknown) {
  const board = parseBlackboard(document) as BlackboardDocument;
  const svg = exportBlackboardSvg(board);
  return { title: board.title || "Blackboard", width: 1000, height: 625, svg, sourceDocument: board };
}
