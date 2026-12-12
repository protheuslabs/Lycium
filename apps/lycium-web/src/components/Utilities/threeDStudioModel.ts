export type Vector3Tuple = [number, number, number];
export type ThreeDPrimitive = "box" | "sphere" | "cylinder" | "cone" | "plane" | "torus" | "pyramid" | "circle";
export type GeometrySpec =
  | { kind: "box"; width: number; height: number; depth: number }
  | { kind: "sphere"; radius: number; widthSegments: number; heightSegments: number }
  | { kind: "cylinder"; radiusTop: number; radiusBottom: number; height: number; radialSegments: number }
  | { kind: "cone"; radius: number; height: number; radialSegments: number }
  | { kind: "plane"; width: number; height: number }
  | { kind: "torus"; radius: number; tube: number; radialSegments: number; tubularSegments: number }
  | { kind: "pyramid"; size: number; height: number }
  | { kind: "circle"; radius: number; segments: number }
  | { kind: "mesh"; vertices: Vector3Tuple[]; faces: number[][] };

export type StudioMaterial = {
  id: string;
  name: string;
  color: string;
  roughness: number;
  metalness: number;
  opacity: number;
  emissive: string;
  wireframe: boolean;
};

export type ThreeDObject = {
  id: string;
  name: string;
  kind: "mesh" | "group" | "camera" | "pointLight" | "directionalLight" | "ambientLight";
  parentId: string | null;
  visible: boolean;
  position: Vector3Tuple;
  rotation: Vector3Tuple;
  scale: Vector3Tuple;
  geometry?: GeometrySpec;
  materialId?: string;
  light?: { color: string; intensity: number; distance?: number };
  camera?: { projection: "perspective" | "orthographic"; fov: number; near: number; far: number; zoom: number };
};

export type ThreeDStudioDocument = {
  format: "lycium-3d-scene";
  version: 1;
  id: string;
  title: string;
  unit: "meter";
  coordinateSystem: "right-handed-y-up";
  updatedAt: string;
  objects: ThreeDObject[];
  materials: StudioMaterial[];
  settings: { background: string; grid: boolean; axes: boolean; cameraProjection: "perspective" | "orthographic"; activeCamera: { position: Vector3Tuple; target: Vector3Tuple; fov: number; zoom: number } };
};

export type ThreeDStudioCommand =
  | { type: "createPrimitive"; primitive: ThreeDPrimitive; id?: string; name?: string; position?: Vector3Tuple }
  | { type: "createLight"; light: "pointLight" | "directionalLight" | "ambientLight"; id?: string; name?: string }
  | { type: "createCamera"; id?: string; name?: string }
  | { type: "setTransform"; id: string; transform: Partial<Pick<ThreeDObject, "position" | "rotation" | "scale">> }
  | { type: "setGeometry"; id: string; geometry: GeometrySpec }
  | { type: "setMaterial"; id: string; material: Partial<Omit<StudioMaterial, "id" | "name">> }
  | { type: "setLight"; id: string; light: Partial<NonNullable<ThreeDObject["light"]>> }
  | { type: "setCamera"; id: string; camera: Partial<NonNullable<ThreeDObject["camera"]>> }
  | { type: "setSceneSettings"; settings: Partial<Pick<ThreeDStudioDocument["settings"], "background" | "grid" | "axes" | "cameraProjection">> & { activeCamera?: Partial<ThreeDStudioDocument["settings"]["activeCamera"]> } }
  | { type: "rename"; id: string; name: string }
  | { type: "setVisibility"; id: string; visible: boolean }
  | { type: "delete"; ids: string[] }
  | { type: "duplicate"; ids: string[] }
  | { type: "group"; ids: string[]; id?: string; name?: string }
  | { type: "reparent"; ids: string[]; parentId: string | null }
  | { type: "reorder"; id: string; direction: "up" | "down" }
  | { type: "moveVertices"; id: string; indices: number[]; delta: Vector3Tuple }
  | { type: "extrudeFaces"; id: string; indices: number[]; distance: number }
  | { type: "deleteFaces"; id: string; indices: number[] }
  | { type: "subdivideFaces"; id: string; indices: number[] };

export type ThreeDStudioCommandResult =
  | { ok: true; document: ThreeDStudioDocument; affectedIds: string[]; message: string }
  | { ok: false; error: { code: "invalid_document" | "invalid_command" | "not_found" | "unsupported"; message: string } };

const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
const MAX_OBJECTS = 500;
const MAX_VERTICES = 80_000;
const MAX_FACES = 100_000;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const clone = <T,>(value: T): T => structuredClone(value);
const newId = (prefix: string) => `${prefix}-${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)}`;
const vec = (x = 0, y = 0, z = 0): Vector3Tuple => [x, y, z];

function material(id: string, name: string, color: string, roughness = 0.72, metalness = 0.04): StudioMaterial {
  return { id, name, color, roughness, metalness, opacity: 1, emissive: "#000000", wireframe: false };
}

export function primitiveGeometry(kind: ThreeDPrimitive): GeometrySpec {
  switch (kind) {
    case "box": return { kind, width: 1, height: 1, depth: 1 };
    case "sphere": return { kind, radius: 0.5, widthSegments: 24, heightSegments: 16 };
    case "cylinder": return { kind, radiusTop: 0.5, radiusBottom: 0.5, height: 1, radialSegments: 24 };
    case "cone": return { kind, radius: 0.5, height: 1, radialSegments: 24 };
    case "plane": return { kind, width: 1, height: 1 };
    case "torus": return { kind, radius: 0.5, tube: 0.15, radialSegments: 12, tubularSegments: 36 };
    case "pyramid": return { kind, size: 1, height: 1 };
    case "circle": return { kind, radius: 0.5, segments: 32 };
  }
}

export function geometryToTopology(spec: GeometrySpec): Extract<GeometrySpec, { kind: "mesh" }> {
  if (spec.kind === "mesh") return clone(spec);
  const vertices: Vector3Tuple[] = [];
  const faces: number[][] = [];
  if (spec.kind === "box") {
    const x = spec.width/2, y = spec.height/2, z = spec.depth/2;
    vertices.push([-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]);
    faces.push([0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[1,2,6,5],[0,4,7,3]);
  } else if (spec.kind === "plane") {
    const x = spec.width/2, y = spec.height/2;
    vertices.push([-x,-y,0],[x,-y,0],[x,y,0],[-x,y,0]); faces.push([0,1,2,3]);
  } else if (spec.kind === "pyramid") {
    const x = spec.size/2, h = spec.height/2;
    vertices.push([-x,-h,-x],[x,-h,-x],[x,-h,x],[-x,-h,x],[0,h,0]); faces.push([0,3,2,1],[0,1,4],[1,2,4],[2,3,4],[3,0,4]);
  } else if (spec.kind === "circle") {
    vertices.push([0,0,0]);
    for (let index=0; index<spec.segments; index++) { const angle = index/spec.segments*Math.PI*2; vertices.push([Math.cos(angle)*spec.radius,Math.sin(angle)*spec.radius,0]); }
    for (let index=0; index<spec.segments; index++) faces.push([0,index+1,(index+1)%spec.segments+1]);
  } else if (spec.kind === "sphere") {
    const rows = Math.max(3, Math.min(spec.heightSegments, 32)), columns = Math.max(6, Math.min(spec.widthSegments, 64));
    vertices.push([0,spec.radius,0]);
    for (let row=1; row<rows; row++) { const phi = row/rows*Math.PI; for (let column=0; column<columns; column++) { const theta = column/columns*Math.PI*2; vertices.push([spec.radius*Math.sin(phi)*Math.cos(theta),spec.radius*Math.cos(phi),spec.radius*Math.sin(phi)*Math.sin(theta)]); } }
    const bottom = vertices.push([0,-spec.radius,0])-1;
    for (let column=0; column<columns; column++) faces.push([0,1+column,1+(column+1)%columns]);
    for (let row=0; row<rows-2; row++) for (let column=0; column<columns; column++) { const a=1+row*columns+column,b=1+row*columns+(column+1)%columns,c=b+columns,d=a+columns; faces.push([a,b,c,d]); }
    const lastRing = 1+(rows-2)*columns;
    for (let column=0; column<columns; column++) faces.push([lastRing+column,bottom,lastRing+(column+1)%columns]);
  } else if (spec.kind === "cylinder" || spec.kind === "cone") {
    const segments = Math.min(spec.kind === "cone" ? spec.radialSegments : spec.radialSegments, 64);
    const topRadius = spec.kind === "cone" ? 0 : spec.radiusTop, bottomRadius = spec.kind === "cone" ? spec.radius : spec.radiusBottom, halfHeight = (spec.kind === "cone" ? spec.height : spec.height)/2;
    const bottomStart = 0, topStart = segments;
    for (let index=0; index<segments; index++) { const angle=index/segments*Math.PI*2; vertices.push([Math.cos(angle)*bottomRadius,-halfHeight,Math.sin(angle)*bottomRadius]); }
    for (let index=0; index<segments; index++) { const angle=index/segments*Math.PI*2; vertices.push([Math.cos(angle)*topRadius,halfHeight,Math.sin(angle)*topRadius]); }
    for (let index=0; index<segments; index++) { const next=(index+1)%segments; if (topRadius===0) faces.push([bottomStart+index,topStart, bottomStart+next]); else if (bottomRadius===0) faces.push([bottomStart+index,topStart+index,topStart+next]); else faces.push([bottomStart+index,topStart+index,topStart+next,bottomStart+next]); }
    if (bottomRadius>0) { const center=vertices.push([0,-halfHeight,0])-1; for (let index=0; index<segments; index++) faces.push([center,bottomStart+(index+1)%segments,bottomStart+index]); }
    if (topRadius>0) { const center=vertices.push([0,halfHeight,0])-1; for (let index=0; index<segments; index++) faces.push([center,topStart+index,topStart+(index+1)%segments]); }
  } else if (spec.kind === "torus") {
    const radial=Math.min(spec.radialSegments,24), tubular=Math.min(spec.tubularSegments,48);
    for (let row=0; row<radial; row++) for (let column=0; column<tubular; column++) { const u=row/radial*Math.PI*2,v=column/tubular*Math.PI*2,r=spec.radius+spec.tube*Math.cos(v); vertices.push([r*Math.cos(u),spec.tube*Math.sin(v),r*Math.sin(u)]); }
    for (let row=0; row<radial; row++) for (let column=0; column<tubular; column++) { const a=row*tubular+column,b=row*tubular+(column+1)%tubular,c=((row+1)%radial)*tubular+(column+1)%tubular,d=((row+1)%radial)*tubular+column; faces.push([a,d,c,b]); }
  }
  return { kind: "mesh", vertices, faces };
}

export function createSceneDocument(title = "Untitled Scene", id = newId("scene")): ThreeDStudioDocument {
  return parseThreeDStudioDocument({
    format: "lycium-3d-scene", version: 1, id, title, unit: "meter", coordinateSystem: "right-handed-y-up", updatedAt: new Date().toISOString(),
    objects: [], materials: [material("mat-default", "Default", "#4f8fd9")],
    settings: { background: "#202833", grid: true, axes: true, cameraProjection: "perspective", activeCamera: { position: [7, 6, 9], target: [0, 1, 0], fov: 45, zoom: 1 } },
  });
}

function addRawObject(document: ThreeDStudioDocument, input: Omit<ThreeDObject, "visible" | "rotation" | "scale"> & Partial<Pick<ThreeDObject, "visible" | "rotation" | "scale">>): ThreeDStudioDocument {
  const object: ThreeDObject = { ...input, visible: input.visible ?? true, rotation: input.rotation ?? vec(), scale: input.scale ?? vec(1, 1, 1) };
  return { ...document, objects: [...document.objects, object] };
}

export function createRoomDemoScene(id = "3d-demo-room"): ThreeDStudioDocument {
  let document = createSceneDocument("Furnished studio room", id);
  const palette = [
    material("mat-room", "Warm plaster", "#d5d0c6", 0.92),
    material("mat-floor", "Oak floor", "#9a704c", 0.78),
    material("mat-fabric", "Deep teal fabric", "#347d83", 0.95),
    material("mat-wood", "Walnut", "#754c36", 0.62),
    material("mat-metal", "Brushed brass", "#c69b54", 0.34, 0.62),
    material("mat-glass", "Blue glass", "#80b8cf", 0.22, 0.12),
  ];
  document = { ...document, materials: [...document.materials, ...palette] };
  const add = (name: string, geometry: GeometrySpec, position: Vector3Tuple, materialId: string, rotation = vec()) => {
    const id = newId("obj");
    document = addRawObject(document, { id, name, kind: "mesh", parentId: null, position, rotation, geometry, materialId });
  };
  add("Oak floor", { kind: "box", width: 8, height: 0.18, depth: 7 }, [0, -0.09, 0], "mat-floor");
  add("Back wall", { kind: "box", width: 8, height: 3.2, depth: 0.16 }, [0, 1.6, -3.42], "mat-room");
  add("Left wall", { kind: "box", width: 0.16, height: 3.2, depth: 7 }, [-3.92, 1.6, 0], "mat-room");
  add("Right wall", { kind: "box", width: 0.16, height: 3.2, depth: 7 }, [3.92, 1.6, 0], "mat-room");
  add("Window", { kind: "box", width: 2, height: 1.35, depth: 0.08 }, [0.1, 2.05, -3.27], "mat-glass");
  add("Sofa base", { kind: "box", width: 2.35, height: 0.5, depth: 0.9 }, [-1.2, 0.36, 0.65], "mat-fabric");
  add("Sofa back", { kind: "box", width: 2.35, height: 0.75, depth: 0.22 }, [-1.2, 0.93, 1.02], "mat-fabric");
  add("Coffee table", { kind: "box", width: 1.45, height: 0.12, depth: 0.82 }, [0.05, 0.57, -0.1], "mat-wood");
  add("Coffee table legs", { kind: "box", width: 1.22, height: 0.5, depth: 0.62 }, [0.05, 0.27, -0.1], "mat-wood");
  add("Reading chair", { kind: "box", width: 0.9, height: 0.74, depth: 0.82 }, [2.25, 0.48, 0.4], "mat-fabric", [0, -0.34, 0]);
  add("Side table", { kind: "cylinder", radiusTop: 0.36, radiusBottom: 0.36, height: 0.56, radialSegments: 24 }, [2.15, 0.28, -0.75], "mat-wood");
  add("Floor lamp stem", { kind: "cylinder", radiusTop: 0.035, radiusBottom: 0.035, height: 1.65, radialSegments: 12 }, [2.8, 0.98, -1.15], "mat-metal");
  add("Floor lamp shade", { kind: "cone", radius: 0.32, height: 0.42, radialSegments: 24 }, [2.8, 1.88, -1.15], "mat-metal");
  document = addRawObject(document, { id: "light-main", name: "Softbox", kind: "directionalLight", parentId: null, position: [3, 6, 4], light: { color: "#fff2dc", intensity: 2.2 } });
  document = addRawObject(document, { id: "light-fill", name: "Window fill", kind: "ambientLight", parentId: null, position: [0, 2, -2], light: { color: "#d8edff", intensity: 1.1 } });
  document = addRawObject(document, { id: "camera-main", name: "Room camera", kind: "camera", parentId: null, position: [7, 5.2, 9], camera: { projection: "perspective", fov: 44, near: 0.1, far: 1000, zoom: 1 } });
  return parseThreeDStudioDocument(document);
}

function assertId(id: unknown, label: string): asserts id is string {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) throw new Error(`${label} has an invalid identifier.`);
}
function assertVector(value: unknown, label: string, allowZeroScale = true): asserts value is Vector3Tuple {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(item => typeof item === "number" && Number.isFinite(item) && Math.abs(item) <= 1_000_000)) throw new Error(`${label} must contain three finite coordinates.`);
  if (!allowZeroScale && value.some(item => Math.abs(item) < 1e-6)) throw new Error(`${label} components cannot be zero.`);
}
function validGeometry(value: unknown): asserts value is GeometrySpec {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Object geometry is invalid.");
  const item = value as Record<string, unknown>;
  const number = (key: string, minimum = 0.001, maximum = 100_000) => {
    if (typeof item[key] !== "number" || !Number.isFinite(item[key]) || (item[key] as number) < minimum || (item[key] as number) > maximum) throw new Error(`Geometry ${key} is outside supported limits.`);
  };
  const integer = (key: string, minimum: number, maximum: number) => {
    if (!Number.isInteger(item[key]) || (item[key] as number) < minimum || (item[key] as number) > maximum) throw new Error(`Geometry ${key} is outside supported limits.`);
  };
  switch (item.kind) {
    case "box": number("width"); number("height"); number("depth"); return;
    case "sphere": number("radius"); integer("widthSegments", 3, 128); integer("heightSegments", 2, 128); return;
    case "cylinder": number("radiusTop", 0, 100_000); number("radiusBottom", 0, 100_000); number("height"); integer("radialSegments", 3, 128); if (item.radiusTop === 0 && item.radiusBottom === 0) throw new Error("A cylinder must have at least one non-zero radius."); return;
    case "cone": number("radius"); number("height"); integer("radialSegments", 3, 128); return;
    case "plane": number("width"); number("height"); return;
    case "torus": number("radius"); number("tube"); integer("radialSegments", 3, 64); integer("tubularSegments", 3, 128); if ((item.radius as number) <= (item.tube as number)) throw new Error("A torus radius must be larger than its tube radius."); return;
    case "pyramid": number("size"); number("height"); return;
    case "circle": number("radius"); integer("segments", 3, 256); return;
    case "mesh": {
      if (!Array.isArray(item.vertices) || !item.vertices.length || item.vertices.length > MAX_VERTICES || !Array.isArray(item.faces) || !item.faces.length || item.faces.length > MAX_FACES) throw new Error("Mesh vertex or face count exceeds supported limits.");
      item.vertices.forEach((point, index) => assertVector(point, `Vertex ${index + 1}`));
      item.faces.forEach((face, faceIndex) => {
        if (!Array.isArray(face) || face.length < 3 || face.length > 256 || face.some(index => !Number.isInteger(index) || (index as number) < 0 || (index as number) >= (item.vertices as unknown[]).length)) throw new Error(`Mesh face ${faceIndex + 1} contains invalid vertex indices.`);
      });
      return;
    }
    default: throw new Error("This geometry type is not supported.");
  }
}

export function parseThreeDStudioDocument(value: unknown): ThreeDStudioDocument {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid Lycium 3D scene document.");
  if (new TextEncoder().encode(JSON.stringify(value)).byteLength > MAX_DOCUMENT_BYTES) throw new Error("3D scene documents are limited to 25 MB.");
  const document = value as Partial<ThreeDStudioDocument>;
  if (document.format !== "lycium-3d-scene" || document.version !== 1) throw new Error("This is not a supported Lycium 3D scene version.");
  assertId(document.id, "Scene");
  if (typeof document.title !== "string" || !document.title.trim() || document.title.length > 160 || document.unit !== "meter" || document.coordinateSystem !== "right-handed-y-up" || typeof document.updatedAt !== "string" || !Number.isFinite(Date.parse(document.updatedAt))) throw new Error("Scene metadata or unit convention is invalid.");
  if (!Array.isArray(document.objects) || document.objects.length > MAX_OBJECTS || !Array.isArray(document.materials) || document.materials.length > 500) throw new Error("Scene object or material count exceeds supported limits.");
  const materialIds = new Set<string>();
  for (const entry of document.materials) {
    assertId(entry?.id, "Material");
    if (materialIds.has(entry.id) || typeof entry.name !== "string" || !entry.name.trim() || entry.name.length > 100 || !COLOR_PATTERN.test(entry.color) || !COLOR_PATTERN.test(entry.emissive) || ![entry.roughness, entry.metalness, entry.opacity].every(number => Number.isFinite(number) && number >= 0 && number <= 1) || typeof entry.wireframe !== "boolean") throw new Error("A scene material contains invalid properties.");
    materialIds.add(entry.id);
  }
  const ids = new Set<string>();
  for (const object of document.objects) {
    assertId(object?.id, "Object");
    if (ids.has(object.id) || typeof object.name !== "string" || !object.name.trim() || object.name.length > 120 || !["mesh", "group", "camera", "pointLight", "directionalLight", "ambientLight"].includes(object.kind) || typeof object.visible !== "boolean") throw new Error("A scene object has invalid identity or properties.");
    ids.add(object.id);
    assertVector(object.position, `${object.name} position`);
    assertVector(object.rotation, `${object.name} rotation`);
    assertVector(object.scale, `${object.name} scale`, false);
    if (object.kind === "mesh") {
      if (!object.geometry || !object.materialId) throw new Error(`Mesh “${object.name}” requires geometry and a material.`);
      validGeometry(object.geometry);
      if (!materialIds.has(object.materialId)) throw new Error(`Mesh “${object.name}” references a missing material.`);
    }
    if (["pointLight", "directionalLight", "ambientLight"].includes(object.kind) && (!object.light || !COLOR_PATTERN.test(object.light.color) || !Number.isFinite(object.light.intensity) || object.light.intensity < 0 || object.light.intensity > 100 || (object.light.distance !== undefined && (!Number.isFinite(object.light.distance) || object.light.distance < 0 || object.light.distance > 100_000)))) throw new Error(`Light “${object.name}” has invalid settings.`);
    if (object.kind === "camera" && (!object.camera || !["perspective", "orthographic"].includes(object.camera.projection) || !Number.isFinite(object.camera.fov) || object.camera.fov < 1 || object.camera.fov > 179 || !Number.isFinite(object.camera.near) || object.camera.near <= 0 || !Number.isFinite(object.camera.far) || object.camera.far <= object.camera.near || !Number.isFinite(object.camera.zoom) || object.camera.zoom <= 0 || object.camera.zoom > 100)) throw new Error(`Camera “${object.name}” has invalid settings.`);
  }
  for (const object of document.objects) if (object.parentId !== null && (!ids.has(object.parentId) || object.parentId === object.id)) throw new Error(`Object “${object.name}” references an invalid parent.`);
  for (const object of document.objects) {
    const visited = new Set([object.id]); let parentId = object.parentId;
    while (parentId) { if (visited.has(parentId)) throw new Error("Scene hierarchy cannot contain cycles."); visited.add(parentId); parentId = document.objects.find(item => item.id === parentId)?.parentId ?? null; }
  }
  const settings = document.settings;
  if (!settings || !COLOR_PATTERN.test(settings.background) || typeof settings.grid !== "boolean" || typeof settings.axes !== "boolean" || !["perspective", "orthographic"].includes(settings.cameraProjection)) throw new Error("Scene viewport settings are invalid.");
  assertVector(settings.activeCamera.position, "Camera position"); assertVector(settings.activeCamera.target, "Camera target");
  if (![settings.activeCamera.fov, settings.activeCamera.zoom].every(number => Number.isFinite(number) && number > 0) || settings.activeCamera.fov >= 179 || settings.activeCamera.zoom > 100) throw new Error("Scene camera settings are invalid.");
  return clone(document as ThreeDStudioDocument);
}

function requireObject(document: ThreeDStudioDocument, id: string): ThreeDObject {
  const object = document.objects.find(item => item.id === id);
  if (!object) throw new Error(`Scene object “${id}” was not found.`);
  return object;
}
function cleanDeletedParents(document: ThreeDStudioDocument, deleted: Set<string>): ThreeDStudioDocument {
  let objects = document.objects.filter(object => !deleted.has(object.id));
  objects = objects.map(object => object.parentId && deleted.has(object.parentId) ? { ...object, parentId: null } : object);
  return { ...document, objects };
}
function validateTransform(transform: Partial<Pick<ThreeDObject, "position" | "rotation" | "scale">>): void {
  if (transform.position) assertVector(transform.position, "Position");
  if (transform.rotation) assertVector(transform.rotation, "Rotation");
  if (transform.scale) assertVector(transform.scale, "Scale", false);
}
function faceNormal(vertices: Vector3Tuple[], face: number[]): Vector3Tuple {
  const a = vertices[face[0]!]!, b = vertices[face[1]!]!, c = vertices[face[2]!]!;
  const u: Vector3Tuple = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], v: Vector3Tuple = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
  const n: Vector3Tuple = [u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]];
  const length = Math.hypot(...n) || 1;
  return [n[0]/length, n[1]/length, n[2]/length];
}
function editableMesh(document: ThreeDStudioDocument, id: string): { object: ThreeDObject; geometry: Extract<GeometrySpec, { kind: "mesh" }> } {
  const object = requireObject(document, id);
  if (object.kind !== "mesh" || object.geometry?.kind !== "mesh") throw new Error("Enter Edit Mode to convert this primitive to editable mesh geometry first.");
  return { object, geometry: object.geometry };
}

function extrudeFaces(geometry: Extract<GeometrySpec, { kind: "mesh" }>, indices: number[], distance: number): Extract<GeometrySpec, { kind: "mesh" }> {
  if (!Number.isFinite(distance) || distance < 0.001 || distance > 1000) throw new Error("Extrusion distance must be between 0.001 and 1,000 meters.");
  const selected = new Set(indices);
  if (!selected.size || [...selected].some(index => !Number.isInteger(index) || index < 0 || index >= geometry.faces.length)) throw new Error("Select one or more faces to extrude.");
  const vertices = geometry.vertices.map(point => [...point] as Vector3Tuple);
  const faces = geometry.faces.filter((_, index) => !selected.has(index)).map(face => [...face]);
  const selectedFaces = [...selected].map(index => geometry.faces[index]!);
  const vertexNormals = new Map<number, Vector3Tuple>();
  for (const face of selectedFaces) {
    const normal = faceNormal(geometry.vertices, face);
    for (const vertexIndex of face) {
      const prior = vertexNormals.get(vertexIndex) ?? vec();
      vertexNormals.set(vertexIndex, [prior[0]+normal[0], prior[1]+normal[1], prior[2]+normal[2]]);
    }
  }
  const duplicate = new Map<number, number>();
  for (const [index, raw] of vertexNormals) {
    const length = Math.hypot(...raw) || 1; const normal = raw.map(value => value / length) as Vector3Tuple;
    const point = geometry.vertices[index]!;
    duplicate.set(index, vertices.push([point[0]+normal[0]*distance, point[1]+normal[1]*distance, point[2]+normal[2]*distance])-1);
  }
  const edgeKey = (a: number, b: number) => a < b ? `${a}:${b}` : `${b}:${a}`;
  const selectedEdgeCounts = new Map<string, { count: number; edge: [number, number] }>();
  selectedFaces.forEach(face => face.forEach((a, index) => {
    const b = face[(index+1)%face.length]!; const key = edgeKey(a,b); const found = selectedEdgeCounts.get(key);
    selectedEdgeCounts.set(key, { count: (found?.count ?? 0)+1, edge: [a,b] });
  }));
  for (const { count, edge: [a,b] } of selectedEdgeCounts.values()) if (count === 1) faces.push([a,b,duplicate.get(b)!,duplicate.get(a)!]);
  const topFaces = selectedFaces.map(face => face.map(index => duplicate.get(index)!));
  faces.push(...topFaces);
  if (vertices.length > MAX_VERTICES || faces.length > MAX_FACES) throw new Error("This edit exceeds supported mesh size limits.");
  return { kind: "mesh", vertices, faces };
}

function subdivideFaces(geometry: Extract<GeometrySpec, { kind: "mesh" }>, indices: number[]): Extract<GeometrySpec, { kind: "mesh" }> {
  const selected = new Set(indices);
  if (!selected.size || [...selected].some(index => !Number.isInteger(index) || index < 0 || index >= geometry.faces.length)) throw new Error("Select one or more faces to subdivide.");
  const vertices = geometry.vertices.map(point => [...point] as Vector3Tuple);
  const midpointCache = new Map<string, number>();
  const midpoint = (a: number, b: number) => {
    const key = a < b ? `${a}:${b}` : `${b}:${a}`;
    if (!midpointCache.has(key)) {
      const p = geometry.vertices[a]!, q = geometry.vertices[b]!;
      midpointCache.set(key, vertices.push([(p[0]+q[0])/2, (p[1]+q[1])/2, (p[2]+q[2])/2])-1);
    }
    return midpointCache.get(key)!;
  };
  const faces: number[][] = [];
  geometry.faces.forEach((face, faceIndex) => {
    if (!selected.has(faceIndex)) { faces.push([...face]); return; }
    const midpoints = face.map((vertex, index) => midpoint(vertex, face[(index+1)%face.length]!));
    const center = vertices.push([face.reduce((sum, index) => sum + geometry.vertices[index]![0], 0)/face.length, face.reduce((sum, index) => sum + geometry.vertices[index]![1], 0)/face.length, face.reduce((sum, index) => sum + geometry.vertices[index]![2], 0)/face.length])-1;
    face.forEach((vertex, index) => faces.push([vertex, midpoints[index]!, center, midpoints[(index+face.length-1)%face.length]!]));
  });
  if (vertices.length > MAX_VERTICES || faces.length > MAX_FACES) throw new Error("This edit exceeds supported mesh size limits.");
  return { kind: "mesh", vertices, faces };
}

export function executeThreeDStudioCommand(input: unknown, command: ThreeDStudioCommand): ThreeDStudioCommandResult {
  try {
    let document = parseThreeDStudioDocument(input); let affectedIds: string[] = []; let message = "Scene updated.";
    switch (command.type) {
      case "createPrimitive": {
        const id = command.id ?? newId("obj"); const geometry = primitiveGeometry(command.primitive); const materialId = newId("mat");
        const base = material(materialId, `${command.name ?? command.primitive} material`, "#4f8fd9");
        document = { ...document, materials: [...document.materials, base] };
        document = addRawObject(document, { id, name: command.name ?? `${command.primitive[0]!.toUpperCase()}${command.primitive.slice(1)}`, kind: "mesh", parentId: null, position: command.position ?? vec(), geometry, materialId });
        affectedIds = [id]; message = `Created ${command.primitive}.`; break;
      }
      case "createLight": {
        const id = command.id ?? newId("obj"); document = addRawObject(document, { id, name: command.name ?? command.light.replace("Light", " light"), kind: command.light, parentId: null, position: [2, 3, 2], light: { color: "#fff5df", intensity: command.light === "ambientLight" ? 0.8 : 1.6, ...(command.light === "pointLight" ? { distance: 0 } : {}) } });
        affectedIds = [id]; message = `Created ${command.light.replace("Light", " light")}.`; break;
      }
      case "createCamera": {
        const id=command.id??newId("camera");document=addRawObject(document,{id,name:command.name??"Camera",kind:"camera",parentId:null,position:[4,3,6],camera:{projection:"perspective",fov:45,near:0.1,far:1000,zoom:1}});
        affectedIds=[id];message="Created camera.";break;
      }
      case "setTransform": {
        const object = requireObject(document, command.id); validateTransform(command.transform);
        document = { ...document, objects: document.objects.map(item => item.id === object.id ? { ...item, ...clone(command.transform) } : item) };
        affectedIds = [object.id]; message = `Updated ${object.name} transform.`; break;
      }
      case "setGeometry": {
        const object = requireObject(document, command.id); if (object.kind !== "mesh") throw new Error("Only mesh objects have geometry."); validGeometry(command.geometry);
        document = { ...document, objects: document.objects.map(item => item.id === object.id ? { ...item, geometry: clone(command.geometry) } : item) };
        affectedIds = [object.id]; message = `Updated ${object.name} geometry.`; break;
      }
      case "setMaterial": {
        const object = requireObject(document, command.id); if (!object.materialId) throw new Error("This object does not use a material.");
        const found = document.materials.find(item => item.id === object.materialId); if (!found) throw new Error("Material was not found.");
        const updated = { ...found, ...command.material };
        document = { ...document, materials: document.materials.map(item => item.id === found.id ? updated : item) };
        affectedIds = [object.id]; message = `Updated ${found.name}.`; break;
      }
      case "setLight": {
        const object=requireObject(document,command.id);if(!object.light)throw new Error("Select a light to edit its properties.");
        const currentLight=object.light;
        document={...document,objects:document.objects.map(item=>item.id===object.id?{...item,light:{...currentLight,...command.light}}:item)};
        affectedIds=[object.id];message=`Updated ${object.name} light.`;break;
      }
      case "setCamera": {
        const object=requireObject(document,command.id);if(!object.camera)throw new Error("Select a camera to edit its properties.");
        const currentCamera=object.camera;
        document={...document,objects:document.objects.map(item=>item.id===object.id?{...item,camera:{...currentCamera,...command.camera}}:item)};
        affectedIds=[object.id];message=`Updated ${object.name} camera.`;break;
      }
      case "setSceneSettings": {
        const {activeCamera,...viewportSettings}=command.settings;
        document={...document,settings:{...document.settings,...viewportSettings,...(activeCamera?{activeCamera:{...document.settings.activeCamera,...activeCamera}}:{})}};affectedIds=[];message="Updated viewport settings.";break;
      }
      case "rename": {
        const object = requireObject(document, command.id); const name = command.name.trim();
        if (!name || name.length > 120) throw new Error("Object names must contain 1–120 characters.");
        document = { ...document, objects: document.objects.map(item => item.id === object.id ? { ...item, name } : item) };
        affectedIds = [object.id]; message = `Renamed object to ${name}.`; break;
      }
      case "setVisibility": {
        requireObject(document, command.id); document = { ...document, objects: document.objects.map(item => item.id === command.id ? { ...item, visible: command.visible } : item) };
        affectedIds = [command.id]; message = command.visible ? "Object shown." : "Object hidden."; break;
      }
      case "delete": {
        const deleted = new Set(command.ids); if (!deleted.size) throw new Error("Select at least one object to delete.");
        deleted.forEach(id => requireObject(document,id));
        let expanded = new Set(deleted); let changed = true;
        while (changed) { changed = false; for (const object of document.objects) if (object.parentId && expanded.has(object.parentId) && !expanded.has(object.id)) { expanded.add(object.id); changed = true; } }
        document = cleanDeletedParents(document, expanded); affectedIds = [...expanded]; message = `Deleted ${expanded.size} object${expanded.size === 1 ? "" : "s"}.`; break;
      }
      case "duplicate": {
        if (!command.ids.length) throw new Error("Select at least one object to duplicate.");
        const selected = command.ids.map(id => requireObject(document,id)); const mapping = new Map(selected.map(object => [object.id, newId("obj")]));
        const duplicates = selected.map(object => ({ ...clone(object), id: mapping.get(object.id)!, name: `${object.name} copy`, parentId: object.parentId && mapping.has(object.parentId) ? mapping.get(object.parentId)! : object.parentId, position: [object.position[0]+0.35, object.position[1], object.position[2]+0.35] as Vector3Tuple }));
        const materialCopies = new Map<string,string>();
        for (const duplicate of duplicates) if (duplicate.materialId && !materialCopies.has(duplicate.materialId)) { const original = document.materials.find(item => item.id === duplicate.materialId); if (original) { const nextId = newId("mat"); materialCopies.set(original.id,nextId); document = { ...document, materials: [...document.materials, { ...clone(original), id: nextId, name: `${original.name} copy` }] }; } }
        document = { ...document, objects: [...document.objects, ...duplicates.map(object => object.materialId ? { ...object, materialId: materialCopies.get(object.materialId)! } : object)] };
        affectedIds = duplicates.map(object => object.id); message = `Duplicated ${duplicates.length} object${duplicates.length === 1 ? "" : "s"}.`; break;
      }
      case "group": {
        if (command.ids.length < 2) throw new Error("Select at least two objects to create a group.");
        command.ids.forEach(id => requireObject(document,id)); const id = command.id ?? newId("group");
        document = addRawObject(document, { id, name: command.name ?? "Group", kind: "group", parentId: null, position: vec() });
        document = { ...document, objects: document.objects.map(item => command.ids.includes(item.id) ? { ...item, parentId: id } : item) };
        affectedIds = [id]; message = "Grouped selected objects."; break;
      }
      case "reparent": {
        command.ids.forEach(id => requireObject(document,id)); if (command.parentId) { const parent = requireObject(document,command.parentId); if (parent.kind !== "group") throw new Error("Objects can only be parented to a group."); if (command.ids.includes(parent.id)) throw new Error("A group cannot contain itself."); }
        document = { ...document, objects: document.objects.map(item => command.ids.includes(item.id) ? { ...item, parentId: command.parentId } : item) };
        affectedIds = [...command.ids]; message = "Updated scene hierarchy."; break;
      }
      case "reorder": {
        const object = requireObject(document,command.id);
        const siblings = document.objects.filter(item => item.parentId === object.parentId);
        const siblingIndex = siblings.findIndex(item => item.id === object.id);
        const target = siblings[siblingIndex + (command.direction === "up" ? -1 : 1)];
        if (!target) throw new Error(command.direction === "up" ? "Object is already first in its group." : "Object is already last in its group.");
        const from = document.objects.findIndex(item => item.id === object.id);
        const to = document.objects.findIndex(item => item.id === target.id);
        const objects = [...document.objects];
        [objects[from],objects[to]] = [objects[to]!,objects[from]!];
        document = { ...document, objects };
        affectedIds = [object.id]; message = `Moved ${object.name} ${command.direction} in the outliner.`; break;
      }
      case "moveVertices": {
        const { object, geometry } = editableMesh(document,command.id); if (!command.indices.length || !command.delta.every(Number.isFinite)) throw new Error("Select vertices and enter a finite movement.");
        const indices = new Set(command.indices); if ([...indices].some(index => !Number.isInteger(index) || index < 0 || index >= geometry.vertices.length)) throw new Error("Vertex selection is invalid.");
        const next = { ...geometry, vertices: geometry.vertices.map((point,index) => indices.has(index) ? [point[0]+command.delta[0],point[1]+command.delta[1],point[2]+command.delta[2]] as Vector3Tuple : [...point] as Vector3Tuple) };
        document = { ...document, objects: document.objects.map(item => item.id === object.id ? { ...item, geometry: next } : item) }; affectedIds = [object.id]; message = `Moved ${indices.size} mesh vertices.`; break;
      }
      case "extrudeFaces": {
        const { object, geometry } = editableMesh(document,command.id); const next = extrudeFaces(geometry,command.indices,command.distance);
        document = { ...document, objects: document.objects.map(item => item.id === object.id ? { ...item, geometry: next } : item) }; affectedIds = [object.id]; message = `Extruded ${command.indices.length} face${command.indices.length === 1 ? "" : "s"}.`; break;
      }
      case "deleteFaces": {
        const { object, geometry } = editableMesh(document,command.id); const indices = new Set(command.indices);
        if (!indices.size || [...indices].some(index => !Number.isInteger(index) || index < 0 || index >= geometry.faces.length)) throw new Error("Face selection is invalid.");
        const faces = geometry.faces.filter((_,index) => !indices.has(index)); if (!faces.length) throw new Error("A mesh must retain at least one face.");
        const next = { ...geometry, faces };
        document = { ...document, objects: document.objects.map(item => item.id === object.id ? { ...item, geometry: next } : item) }; affectedIds = [object.id]; message = `Deleted ${indices.size} face${indices.size === 1 ? "" : "s"}.`; break;
      }
      case "subdivideFaces": {
        const { object, geometry } = editableMesh(document,command.id); const next = subdivideFaces(geometry,command.indices);
        document = { ...document, objects: document.objects.map(item => item.id === object.id ? { ...item, geometry: next } : item) }; affectedIds = [object.id]; message = `Subdivided ${command.indices.length} face${command.indices.length === 1 ? "" : "s"}.`; break;
      }
      default: throw new Error("This editing command is not supported.");
    }
    document = parseThreeDStudioDocument({ ...document, updatedAt: new Date().toISOString() });
    return { ok: true, document, affectedIds, message };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scene operation failed.";
    const code = message.includes("not found") ? "not_found" : message.includes("Edit Mode") ? "unsupported" : "invalid_command";
    return { ok: false, error: { code, message } };
  }
}

export function setObjectEditableMesh(document: ThreeDStudioDocument, id: string, vertices?: Vector3Tuple[], faces?: number[][]): ThreeDStudioDocument {
  const object = requireObject(document,id);
  if (object.kind !== "mesh" || !object.geometry) throw new Error("Only mesh objects can enter Edit Mode.");
  const geometry = vertices && faces ? { kind: "mesh" as const, vertices: clone(vertices), faces: clone(faces) } : object.geometry.kind === "mesh" ? object.geometry : null;
  if (!geometry) throw new Error("Convert this primitive to editable mesh geometry before entering Edit Mode.");
  validGeometry(geometry);
  return parseThreeDStudioDocument({ ...document, objects: document.objects.map(item => item.id === id ? { ...item, geometry } : item) });
}

export type ThreeDStudioAgentApi = {
  inspect: (document: unknown) => { id: string; title: string; objects: Array<Pick<ThreeDObject, "id" | "name" | "kind" | "parentId" | "visible" | "position" | "rotation" | "scale" | "geometry">>; materials: StudioMaterial[] };
  select: (document: unknown, ids: string[]) => { selectedIds: string[]; objects: ThreeDObject[] };
  execute: (document: unknown, command: ThreeDStudioCommand) => ThreeDStudioCommandResult;
  transaction: (document: unknown, commands: ThreeDStudioCommand[]) => { ok: true; document: ThreeDStudioDocument; undoSnapshot: ThreeDStudioDocument; results: ThreeDStudioCommandResult[] } | { ok: false; error: { code: "invalid_command" | "not_found" | "unsupported" | "invalid_document"; message: string }; failedCommandIndex: number };
};

export const threeDStudioAgentApi: ThreeDStudioAgentApi = {
  inspect(value) { const document = parseThreeDStudioDocument(value); return { id: document.id, title: document.title, objects: clone(document.objects), materials: clone(document.materials) }; },
  select(value, ids) { const document=parseThreeDStudioDocument(value);const selectedIds=[...new Set(ids)];for(const id of selectedIds)requireObject(document,id);return{selectedIds,objects:clone(document.objects.filter(object=>selectedIds.includes(object.id)))}; },
  execute: executeThreeDStudioCommand,
  transaction(value, commands) {
    const undoSnapshot=parseThreeDStudioDocument(value);let document=undoSnapshot;const results:ThreeDStudioCommandResult[]=[];
    for(const [index,command] of commands.entries()){
      const result=executeThreeDStudioCommand(document,command);results.push(result);
      if(!result.ok)return{ok:false,error:result.error,failedCommandIndex:index};
      document=result.document;
    }
    return{ok:true,document,undoSnapshot,results};
  },
};
