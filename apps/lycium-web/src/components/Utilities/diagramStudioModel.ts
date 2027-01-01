export const DIAGRAM_SCHEMA_VERSION = 1 as const;
export type DiagramKind = "diagram" | "architecture";
export type ArchitectureNodeKind = "client" | "web-app" | "api" | "service" | "database" | "cache" | "queue" | "storage" | "external";
export type FlowNodeKind = "process" | "decision" | "start" | "end" | "document" | ArchitectureNodeKind;

export interface DiagramNode {
  id: string;
  kind: FlowNodeKind;
  label: string;
  description: string;
  position: { x: number; y: number };
}
export interface DiagramConnection { id: string; source: string; target: string; label: string }
export interface DiagramDocument {
  schemaVersion: typeof DIAGRAM_SCHEMA_VERSION;
  id: string;
  kind: DiagramKind;
  title: string;
  createdAt: string;
  updatedAt: string;
  nodes: DiagramNode[];
  connections: DiagramConnection[];
}

const MAX_NODES = 500;
const MAX_CONNECTIONS = 2000;
const MAX_LABEL = 160;

export function createDiagramDocument(kind: DiagramKind, title = kind === "diagram" ? "Untitled diagram" : "Untitled architecture"): DiagramDocument {
  const now = new Date().toISOString();
  return { schemaVersion: DIAGRAM_SCHEMA_VERSION, id: crypto.randomUUID(), kind, title, createdAt: now, updatedAt: now, nodes: [], connections: [] };
}

export function parseDiagramDocument(input: unknown, expectedKind?: DiagramKind): DiagramDocument {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("This is not a Lycium diagram document.");
  const value = input as Partial<DiagramDocument>;
  if (value.schemaVersion !== DIAGRAM_SCHEMA_VERSION) throw new Error("This diagram version is not supported.");
  if (value.kind !== "diagram" && value.kind !== "architecture") throw new Error("The diagram type is invalid.");
  if (expectedKind && value.kind !== expectedKind) throw new Error(`This document is for ${value.kind === "diagram" ? "Diagram Studio" : "Architecture Designer"}.`);
  if (typeof value.id !== "string" || !value.id || typeof value.title !== "string" || typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") throw new Error("Diagram document metadata is incomplete.");
  if (!Array.isArray(value.nodes) || !Array.isArray(value.connections) || value.nodes.length > MAX_NODES || value.connections.length > MAX_CONNECTIONS) throw new Error("Diagram size exceeds the supported limit.");
  const ids = new Set<string>();
  for (const node of value.nodes) {
    if (!node || typeof node.id !== "string" || !node.id || ids.has(node.id) || typeof node.label !== "string" || node.label.trim().length < 1 || node.label.length > MAX_LABEL || typeof node.description !== "string" || !node.position || !Number.isFinite(node.position.x) || !Number.isFinite(node.position.y) || !isNodeKind(node.kind, value.kind)) throw new Error("A diagram node is invalid.");
    ids.add(node.id);
  }
  const connectionIds = new Set<string>();
  for (const edge of value.connections) {
    if (!edge || typeof edge.id !== "string" || !edge.id || connectionIds.has(edge.id) || !ids.has(edge.source) || !ids.has(edge.target) || edge.source === edge.target || typeof edge.label !== "string" || edge.label.length > 160) throw new Error("A diagram connection is invalid.");
    connectionIds.add(edge.id);
  }
  if (new TextEncoder().encode(JSON.stringify(value)).byteLength > 5_000_000) throw new Error("Diagram documents are limited to 5 MB.");
  return structuredClone(value as DiagramDocument);
}

function isNodeKind(kind: unknown, docKind: DiagramKind): kind is FlowNodeKind {
  const flow = ["process", "decision", "start", "end", "document"];
  const arch = ["client", "web-app", "api", "service", "database", "cache", "queue", "storage", "external"];
  return typeof kind === "string" && (docKind === "diagram" ? flow.includes(kind) : arch.includes(kind));
}

export function addDiagramNode(document: DiagramDocument, node: DiagramNode): DiagramDocument {
  if (document.nodes.length >= MAX_NODES) throw new Error(`A diagram can contain up to ${MAX_NODES} nodes.`);
  if (document.nodes.some((item) => item.id === node.id)) throw new Error("A node with that ID already exists.");
  return parseDiagramDocument({ ...document, nodes: [...document.nodes, node] }, document.kind);
}

export function connectDiagramNodes(document: DiagramDocument, connection: DiagramConnection): DiagramDocument {
  if (document.connections.some((edge) => edge.source === connection.source && edge.target === connection.target)) throw new Error("Those nodes are already connected.");
  return parseDiagramDocument({ ...document, connections: [...document.connections, connection] }, document.kind);
}

export function removeDiagramNode(document: DiagramDocument, nodeId: string): DiagramDocument {
  return parseDiagramDocument({ ...document, nodes: document.nodes.filter((node) => node.id !== nodeId), connections: document.connections.filter((edge) => edge.source !== nodeId && edge.target !== nodeId) }, document.kind);
}

export function sanitizeDiagramFilename(title: string): string {
  return `${title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "diagram"}.json`;
}

// Mermaid's documented decimal character entities keep labels out of graph syntax.
// Generated node IDs are independent of imported/user-authored IDs.
export function exportDiagramMermaid(document: DiagramDocument): string {
  const escape = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/["#&<>|`\\{}\[\]();%]/g, char => `#${char.charCodeAt(0)};`);
  const ids = new Map(document.nodes.map((node, index) => [node.id, `n${index}`]));
  const nodes = document.nodes.map(node => {
    const id = ids.get(node.id)!;
    const label = `"${escape(node.label)}"`;
    return node.kind === "decision" ? `  ${id}{${label}}` :
      node.kind === "start" || node.kind === "end" ? `  ${id}([${label}])` : `  ${id}[${label}]`;
  });
  const links = document.connections.map(edge => `  ${ids.get(edge.source)} -->${edge.label ? `|"${escape(edge.label)}"|` : ""} ${ids.get(edge.target)}`);
  return ["flowchart LR", ...nodes, ...links, ""].join("\n");
}

// Breadth-first layers stay bounded for feedback loops and disconnected components.
export function arrangeDiagram(document: DiagramDocument): DiagramDocument {
  const incoming = new Set(document.connections.map(edge => edge.target));
  const levels = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  for (const edge of document.connections) outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge.target]);
  const visit = (ids: string[]) => {
    const queue = [...ids];
    ids.forEach(id => levels.set(id, 0));
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i]!;
      for (const target of outgoing.get(id) ?? []) if (!levels.has(target)) {
        levels.set(target, levels.get(id)! + 1);
        queue.push(target);
      }
    }
  };
  visit(document.nodes.filter(node => !incoming.has(node.id)).map(node => node.id));
  for (const node of document.nodes) if (!levels.has(node.id)) visit([node.id]);
  const rows = new Map<number, number>();
  return { ...document, nodes: document.nodes.map(node => {
    const level = levels.get(node.id)!;
    const row = rows.get(level) ?? 0;
    rows.set(level, row + 1);
    return { ...node, position: { x: 80 + level * 240, y: 70 + row * 130 } };
  }) };
}
