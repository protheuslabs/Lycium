export type MapKind = "mind" | "concept";
export type MapNode = { id: string; text: string; parentId: string | null; relation: string; x?: number; y?: number };
export type MapLink = { id: string; source: string; target: string; label: string };
export type ConceptMapData = { version: 1; kind: MapKind; title: string; nodes: MapNode[]; links: MapLink[] };
export type MapPosition = { x: number; y: number; depth: number };
export const EMPTY_CONCEPT_MAP: ConceptMapData = { version: 1, kind: "mind", title: "My study map", nodes: [{ id: "root", text: "Main idea", parentId: null, relation: "" }], links: [] };

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }

export function normalizeConceptMap(value: unknown): ConceptMapData {
  if (!isRecord(value) || !Array.isArray(value.nodes)) return EMPTY_CONCEPT_MAP;
  const kind: MapKind = value.kind === "concept" ? "concept" : "mind";
  const title = typeof value.title === "string" && value.title.trim() ? value.title.slice(0, 100) : "My study map";
  const raw = value.nodes.slice(0, 100).filter(isRecord);
  const ids = new Set<string>();
  const nodes: MapNode[] = [];
  for (const item of raw) {
    if (typeof item.id !== "string" || !item.id || item.id.length > 100 || ids.has(item.id) || typeof item.text !== "string") continue;
    ids.add(item.id);
    nodes.push({ id: item.id, text: item.text.slice(0, 160), parentId: typeof item.parentId === "string" ? item.parentId : null, relation: typeof item.relation === "string" ? item.relation.slice(0, 100) : "", ...(typeof item.x === "number" && Number.isFinite(item.x) ? { x: item.x } : {}), ...(typeof item.y === "number" && Number.isFinite(item.y) ? { y: item.y } : {}) });
  }
  if (!nodes.length) return { ...EMPTY_CONCEPT_MAP, kind, title };
  const root = nodes.find(node => node.parentId === null) ?? nodes[0]!;
  const validIds = new Set(nodes.map(node => node.id));
  const repaired = nodes.map(node => node.id === root.id ? { ...node, parentId: null, relation: "" } : { ...node, parentId: validIds.has(node.parentId ?? "") && node.parentId !== node.id ? node.parentId : root.id });
  const safe = repaired.map(node => {
    if (node.id === root.id) return node;
    let current = node.parentId;
    const chain = new Set([node.id]);
    while (current && current !== root.id) {
      if (chain.has(current)) return { ...node, parentId: root.id };
      chain.add(current);
      current = repaired.find(candidate => candidate.id === current)?.parentId ?? null;
    }
    return current === root.id ? node : { ...node, parentId: root.id };
  });
  const links = Array.isArray(value.links) ? value.links.filter(isRecord).filter((link): link is Record<string, unknown> & MapLink => typeof link.id === "string" && !!link.id && !ids.has(link.id) && typeof link.source === "string" && validIds.has(link.source) && typeof link.target === "string" && validIds.has(link.target) && link.source !== link.target && typeof link.label === "string").slice(0, 200).map(link => ({ id: link.id, source: link.source, target: link.target, label: link.label.slice(0, 100) })) : [];
  return { version: 1, kind, title, nodes: safe, links };
}

export function addMapNode(map: ConceptMapData, node: MapNode): ConceptMapData {
  if (map.nodes.length >= 100) throw new Error("A map can contain up to 100 ideas.");
  if (!node.text.trim() || node.text.trim().length > 160 || !map.nodes.some(item => item.id === node.parentId)) throw new Error("Enter an idea and choose an existing parent idea.");
  return { ...map, nodes: [...map.nodes, { ...node, text: node.text.trim(), relation: node.relation.trim().slice(0, 100) }] };
}

export function addMapLink(map: ConceptMapData, link: MapLink): ConceptMapData {
  if (map.links.length >= 200) throw new Error("A map can contain up to 200 connections.");
  if (!map.nodes.some(node => node.id === link.source) || !map.nodes.some(node => node.id === link.target) || link.source === link.target || !link.label.trim()) throw new Error("Choose two different ideas and describe their relationship.");
  if (map.links.some(item => item.source === link.source && item.target === link.target)) throw new Error("These ideas are already connected.");
  return { ...map, links: [...map.links, { ...link, label: link.label.trim().slice(0, 100) }] };
}

export function updateMapLink(map: ConceptMapData, id: string, label: string): ConceptMapData {
  return { ...map, links: map.links.map(link => link.id === id ? { ...link, label: label.slice(0, 100) } : link) };
}

export function removeMapLink(map: ConceptMapData, id: string): ConceptMapData {
  return { ...map, links: map.links.filter(link => link.id !== id) };
}

export function updateMapNode(map: ConceptMapData, id: string, patch: Partial<Pick<MapNode, "text" | "parentId" | "relation">>): ConceptMapData {
  if (id === map.nodes.find(node => node.parentId === null)?.id && patch.parentId !== undefined) throw new Error("The main idea cannot have a parent.");
  if (patch.parentId !== undefined) {
    if (!patch.parentId || !map.nodes.some(node => node.id === patch.parentId)) throw new Error("Choose an existing parent idea.");
    let candidate: string | null = patch.parentId;
    const visited = new Set<string>();
    while (candidate !== null) {
      if (candidate === id || visited.has(candidate)) throw new Error("An idea cannot connect to itself or its descendants.");
      visited.add(candidate);
      candidate = map.nodes.find(node => node.id === candidate)?.parentId ?? null;
    }
  }
  const next = normalizeConceptMap({ ...map, nodes: map.nodes.map(node => node.id === id ? { ...node, ...patch } : node) });
  if (next.nodes.find(node => node.id === id)?.parentId === id) throw new Error("An idea cannot connect to itself.");
  return next;
}

export function removeMapNode(map: ConceptMapData, id: string): ConceptMapData {
  if (map.nodes.find(node => node.id === id)?.parentId === null) return map;
  const removed = new Set([id]);
  let changed = true;
  while (changed) { changed = false; for (const node of map.nodes) if (node.parentId && removed.has(node.parentId) && !removed.has(node.id)) { removed.add(node.id); changed = true; } }
  return { ...map, nodes: map.nodes.filter(node => !removed.has(node.id)), links: map.links.filter(link => !removed.has(link.source) && !removed.has(link.target)) };
}

export function mapLayout(map: ConceptMapData): Record<string, MapPosition> {
  const children = new Map<string, MapNode[]>();
  for (const node of map.nodes) if (node.parentId) children.set(node.parentId, [...(children.get(node.parentId) ?? []), node]);
  const root = map.nodes.find(node => node.parentId === null) ?? map.nodes[0]!;
  const positions: Record<string, MapPosition> = {};
  if (map.kind === "concept") {
    const leafCounts = new Map<string, number>();
    const leaves = (node: MapNode, path = new Set<string>()): number => {
      if (path.has(node.id)) return 1;
      const next = new Set(path).add(node.id);
      const kids = children.get(node.id) ?? [];
      const count = kids.length ? kids.reduce((sum, child) => sum + leaves(child, next), 0) : 1;
      leafCounts.set(node.id, count); return count;
    };
    const total = leaves(root);
    const place = (node: MapNode, left: number, right: number, depth: number) => {
      positions[node.id] = { x: (left + right) / 2, y: 54 + depth * 112, depth };
      let cursor = left;
      for (const child of children.get(node.id) ?? []) { const width = (right - left) * ((leafCounts.get(child.id) ?? 1) / (leafCounts.get(node.id) ?? 1)); place(child, cursor, cursor + width, depth + 1); cursor += width; }
    };
    place(root, 90, Math.max(910, 90 + total * 185), 0);
  } else {
    const cx = 500, cy = 350;
    positions[root.id] = { x: cx, y: cy, depth: 0 };
    const place = (parent: MapNode, parentX: number, parentY: number, start: number, end: number, depth: number, path = new Set<string>()) => {
      if (depth > 8 || path.has(parent.id)) return;
      const next = new Set(path).add(parent.id);
      const kids = children.get(parent.id) ?? [];
      kids.forEach((child, index) => {
        const sector = (end - start) / kids.length;
        const angle = start + sector * (index + .5);
        const radius = depth === 1 ? 210 : 145;
        const x = parentX + Math.cos(angle) * radius, y = parentY + Math.sin(angle) * radius;
        positions[child.id] = { x, y, depth };
        place(child, x, y, angle - sector * .46, angle + sector * .46, depth + 1, next);
      });
    };
    place(root, cx, cy, -Math.PI, Math.PI, 1);
  }
  for (const node of map.nodes) if (!positions[node.id]) positions[node.id] = { x: 90, y: 166, depth: 1 };
  for (const node of map.nodes) if (Number.isFinite(node.x) && Number.isFinite(node.y)) positions[node.id] = { x: node.x!, y: node.y!, depth: positions[node.id]?.depth ?? 1 };
  return positions;
}
