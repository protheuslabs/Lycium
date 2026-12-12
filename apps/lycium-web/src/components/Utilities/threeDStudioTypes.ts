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
  /** XYZ Euler angles in degrees. Renderer and interchange adapters convert at their boundaries. */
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
