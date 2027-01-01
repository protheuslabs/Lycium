import { validPartition, type Partition } from "./floorPlanRooms";
export type FloorPlanUnit = "m" | "ft";
export type FurnitureKind = "bed" | "sofa" | "desk" | "table" | "wardrobe" | "chair";
export type OpeningKind = "door" | "window";
export type WallSide = "north" | "east" | "south" | "west";

export interface FloorPlanFurniture {
  id: string;
  kind: FurnitureKind;
  label: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  rotation: number;
}

export interface FloorPlanOpening {
  id: string;
  kind: OpeningKind;
  side: WallSide;
  offset: number;
  width: number;
}

export interface FloorPlanDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  unit: FloorPlanUnit;
  roomWidth: number;
  roomDepth: number;
  wallThickness: number;
  grid: number;
  interiorWalls: Array<{ id: string; orientation: "horizontal" | "vertical"; offset: number }>;
  partitions?: Partition[];
  openings: FloorPlanOpening[];
  furniture: FloorPlanFurniture[];
  updatedAt: string;
}

export const FURNITURE_PRESETS: Record<FurnitureKind, { label: string; width: number; depth: number }> = {
  bed: { label: "Bed", width: 2.03, depth: 1.52 },
  sofa: { label: "Sofa", width: 2.1, depth: 0.9 },
  desk: { label: "Desk", width: 1.2, depth: 0.65 },
  table: { label: "Table", width: 1.2, depth: 0.8 },
  wardrobe: { label: "Wardrobe", width: 1.2, depth: 0.6 },
  chair: { label: "Chair", width: 0.5, depth: 0.5 },
};

export const convertLength = (value: number, from: FloorPlanUnit, to: FloorPlanUnit): number =>
  from === to ? value : from === "m" ? value * 3.280839895 : value / 3.280839895;

export function createFloorPlan(title = "Untitled floor plan"): FloorPlanDocument {
  return {
    schemaVersion: 1,
    id: crypto.randomUUID(),
    title,
    unit: "m",
    roomWidth: 6,
    roomDepth: 4.5,
    wallThickness: 0.15,
    grid: 0.1,
    interiorWalls: [], partitions: [],
    openings: [],
    furniture: [
      { id: crypto.randomUUID(), kind: "bed", label: "Bed", x: 0.45, y: 0.45, width: 2.03, depth: 1.52, rotation: 0 },
      { id: crypto.randomUUID(), kind: "desk", label: "Desk", x: 3.9, y: 0.55, width: 1.2, depth: 0.65, rotation: 0 },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function roomArea(document: Pick<FloorPlanDocument, "roomWidth" | "roomDepth">): number {
  return document.roomWidth * document.roomDepth;
}

export function snapToGrid(value: number, grid: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(grid) || grid <= 0) return value;
  return Number((Math.round(value / grid) * grid).toFixed(6));
}

export function moveFurniture(document: FloorPlanDocument, id: string, x: number, y: number): FloorPlanDocument {
  return {
    ...document,
    furniture: document.furniture.map(item => item.id === id ? {
      ...item,
      x: Math.max(0, Math.min(document.roomWidth - item.width, snapToGrid(Math.min(x, document.roomWidth - item.width), document.grid))),
      y: Math.max(0, Math.min(document.roomDepth - item.depth, snapToGrid(Math.min(y, document.roomDepth - item.depth), document.grid))),
    } : item),
    updatedAt: new Date().toISOString(),
  };
}

export function findOpeningOffset(document: FloorPlanDocument, side: WallSide, width: number): number | undefined {
  const length = side === "north" || side === "south" ? document.roomWidth : document.roomDepth;
  if (!Number.isFinite(width) || width <= 0 || width > length) return;
  let start = 0;
  const existing = document.openings.filter(item => item.side === side).sort((a, b) => a.offset - b.offset);
  for (const opening of [...existing, { offset: length, width: 0 }]) {
    const snapped = Math.ceil(start / document.grid) * document.grid;
    if (snapped >= start && snapped + width <= opening.offset) return snapped;
    // A valid exact gap is more useful than rejecting an otherwise fitting opening.
    if (start + width <= opening.offset) return start;
    start = Math.max(start, opening.offset + opening.width);
  }
}

export function editOpening(document: FloorPlanDocument, id: string, patch: Partial<Pick<FloorPlanOpening, "offset" | "width">>): FloorPlanDocument {
  const opening = document.openings.find(item => item.id === id);
  if (!opening) return document;
  const nextOpening = { ...opening, ...patch };
  const sideLength = opening.side === "north" || opening.side === "south" ? document.roomWidth : document.roomDepth;
  if (![nextOpening.offset, nextOpening.width].every(Number.isFinite) || nextOpening.width <= 0 || nextOpening.offset < 0 || nextOpening.offset + nextOpening.width > sideLength) {
    throw new Error("Opening position and width must stay within the selected wall.");
  }
  const overlaps = document.openings.some(other => other.id !== id && other.side === opening.side && nextOpening.offset < other.offset + other.width && other.offset < nextOpening.offset + nextOpening.width);
  if (overlaps) throw new Error("This opening would overlap another opening on the same wall.");
  return { ...document, openings: document.openings.map(item => item.id === id ? nextOpening : item), updatedAt: new Date().toISOString() };
}

export function addFurniture(document: FloorPlanDocument, kind: FurnitureKind): FloorPlanDocument {
  const preset = FURNITURE_PRESETS[kind];
  const count = document.furniture.filter(item => item.kind === kind).length + 1;
  const width = Math.min(preset.width, document.roomWidth);
  const depth = Math.min(preset.depth, document.roomDepth);
  return {
    ...document,
    furniture: [...document.furniture, {
      id: crypto.randomUUID(), kind, label: `${preset.label} ${count}`,
      x: snapToGrid(Math.max(0, (document.roomWidth - width) / 2), document.grid),
      y: snapToGrid(Math.max(0, (document.roomDepth - depth) / 2), document.grid),
      width, depth, rotation: 0,
    }],
    updatedAt: new Date().toISOString(),
  };
}

export function validateFloorPlan(value: unknown): FloorPlanDocument {
  if (!value || typeof value !== "object") throw new Error("Floor plan must be a JSON object.");
  const doc = value as Partial<FloorPlanDocument>;
  if (doc.schemaVersion !== 1 || typeof doc.id !== "string" || typeof doc.title !== "string") throw new Error("Unsupported floor plan document.");
  if (doc.unit !== "m" && doc.unit !== "ft") throw new Error("Floor plan units must be meters or feet.");
  if (![doc.roomWidth, doc.roomDepth, doc.wallThickness, doc.grid].every(v => typeof v === "number" && Number.isFinite(v))) throw new Error("Room dimensions and grid must be finite numbers.");
  if (doc.roomWidth! < 1 || doc.roomWidth! > 100 || doc.roomDepth! < 1 || doc.roomDepth! > 100 || doc.wallThickness! <= 0 || doc.wallThickness! > 1 || doc.grid! <= 0 || doc.grid! > 1) throw new Error("Room dimensions, wall thickness, or grid are outside supported limits.");
  if (!Array.isArray(doc.furniture) || doc.furniture.length > 500 || !Array.isArray(doc.openings) || doc.openings.length > 100 || !Array.isArray(doc.interiorWalls) || doc.interiorWalls.length > 100) throw new Error("Floor plan contains an unsupported number of objects.");
  const ids = new Set<string>();
  for (const item of doc.furniture) {
    if (!item || typeof item.id !== "string" || ids.has(item.id) || !(item.kind in FURNITURE_PRESETS) || ![item.x, item.y, item.width, item.depth, item.rotation].every(Number.isFinite) || item.width <= 0 || item.depth <= 0 || item.x < 0 || item.y < 0 || item.x + item.width > doc.roomWidth! + 0.01 || item.y + item.depth > doc.roomDepth! + 0.01) throw new Error("Floor plan contains invalid or out-of-bounds furniture.");
    ids.add(item.id);
  }
  for (const opening of doc.openings) {
    if (!opening || typeof opening.id !== "string" || ids.has(opening.id) || !["door", "window"].includes(opening.kind) || !["north", "east", "south", "west"].includes(opening.side) || !Number.isFinite(opening.offset) || !Number.isFinite(opening.width) || opening.width <= 0) throw new Error("Floor plan contains an invalid opening.");
    const sideLength = opening.side === "north" || opening.side === "south" ? doc.roomWidth! : doc.roomDepth!;
    if (opening.offset < 0 || opening.offset + opening.width > sideLength) throw new Error("A door or window extends past its wall.");
    ids.add(opening.id);
  }
  if (doc.partitions !== undefined && (!Array.isArray(doc.partitions) || doc.partitions.length > 60)) throw new Error("Invalid partition collection.");
  for (const wall of doc.partitions ?? []) {
    if (!wall || typeof wall.id !== "string" || ids.has(wall.id) || !validPartition(wall, doc.roomWidth!, doc.roomDepth!)) throw new Error("Invalid connected wall.");
    ids.add(wall.id);
  }
  for (const wall of doc.interiorWalls) {
    if (!wall || typeof wall.id !== "string" || ids.has(wall.id) || !["horizontal", "vertical"].includes(wall.orientation) || !Number.isFinite(wall.offset) || wall.offset <= 0 || wall.offset >= (wall.orientation === "vertical" ? doc.roomWidth! : doc.roomDepth!)) throw new Error("Floor plan contains an invalid partition wall.");
    ids.add(wall.id);
  }
  for (let index = 0; index < doc.openings.length; index += 1) {
    for (let next = index + 1; next < doc.openings.length; next += 1) {
      const opening = doc.openings[index]!;
      const other = doc.openings[next]!;
      if (opening.side === other.side && opening.offset < other.offset + other.width && other.offset < opening.offset + opening.width) throw new Error("Openings on the same wall cannot overlap.");
    }
  }
  return doc as FloorPlanDocument;
}

export function resizeFloorPlan(document: FloorPlanDocument, key: "roomWidth" | "roomDepth", value: number): FloorPlanDocument {
  if (!Number.isFinite(value) || value < 1 || value > 100) throw new Error("Room dimensions must be between 1 and 100 meters.");
  const next = { ...document, [key]: value };
  return validateFloorPlan({ ...next, furniture: document.furniture.map(item => ({
    ...item, x: Math.min(item.x, Math.max(0, next.roomWidth - item.width)), y: Math.min(item.y, Math.max(0, next.roomDepth - item.depth)),
  })), updatedAt: new Date().toISOString() });
}
