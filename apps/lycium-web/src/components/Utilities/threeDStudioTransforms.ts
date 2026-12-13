import * as THREE from "three";

export type TransformTuple = [number,number,number];
export type TransformNode = { id:string;parentId:string|null;position:TransformTuple;rotation:TransformTuple;scale:TransformTuple };
export type LocalTransform = Pick<TransformNode,"position"|"rotation"|"scale">;

export type WorldTransform = THREE.Matrix4;

export function eulerRadiansFromDocumentRotation(rotation: TransformTuple): [number, number, number] {
  return rotation.map(THREE.MathUtils.degToRad) as [number, number, number];
}

function localMatrix(object: TransformNode): THREE.Matrix4 {
  const position = new THREE.Vector3(...object.position);
  const rotation = new THREE.Euler(...eulerRadiansFromDocumentRotation(object.rotation), "XYZ");
  const quaternion = new THREE.Quaternion().setFromEuler(rotation);
  const scale = new THREE.Vector3(...object.scale);
  return new THREE.Matrix4().compose(position, quaternion, scale);
}

export function calculateWorldTransforms<T extends TransformNode>(objects: T[]): Map<string, WorldTransform> {
  const byId = new Map(objects.map(object => [object.id, object]));
  const world = new Map<string, THREE.Matrix4>();
  const resolving = new Set<string>();
  const resolve = (id: string): THREE.Matrix4 => {
    const cached = world.get(id);
    if (cached) return cached;
    const object = byId.get(id);
    if (!object) throw new Error(`Scene object “${id}” was not found.`);
    if (resolving.has(id)) throw new Error("The scene hierarchy contains a parent cycle.");
    resolving.add(id);
    const result = object.parentId
      ? resolve(object.parentId).clone().multiply(localMatrix(object))
      : localMatrix(object);
    resolving.delete(id);
    world.set(id, result);
    return result;
  };
  for (const object of objects) resolve(object.id);
  return world;
}

export function selectedHierarchyRoots<T extends TransformNode>(objects: T[], ids: string[]): T[] {
  const byId = new Map(objects.map(object => [object.id, object]));
  const unique = [...new Set(ids)].map(id => {
    const object = byId.get(id);
    if (!object) throw new Error(`Scene object “${id}” was not found.`);
    return object;
  });
  const selected = new Set(unique.map(object => object.id));
  return unique.filter(object => {
    let parentId = object.parentId;
    while (parentId) {
      if (selected.has(parentId)) return false;
      parentId = byId.get(parentId)?.parentId ?? null;
    }
    return true;
  });
}

export function localTransformFromMatrix(matrix: THREE.Matrix4): LocalTransform {
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  matrix.decompose(position, quaternion, scale);
  const reconstructed = new THREE.Matrix4().compose(position, quaternion, scale);
  const values = matrix.elements;
  const rebuilt = reconstructed.elements;
  const magnitude = Math.max(1, ...values.map(Math.abs));
  if (values.some((value, index) => Math.abs(value - rebuilt[index]!) > magnitude * 1e-6)) {
    throw new Error("This hierarchy change would introduce shear that the scene transform format cannot represent.");
  }
  const euler = new THREE.Euler().setFromQuaternion(quaternion, "XYZ");
  const degrees = (value: number) => THREE.MathUtils.radToDeg(value);
  return {
    position: position.toArray() as TransformTuple,
    rotation: [degrees(euler.x), degrees(euler.y), degrees(euler.z)],
    scale: scale.toArray() as TransformTuple,
  };
}

export function applyWorldDeltaToLocalTransform(
  initialWorld: THREE.Matrix4,
  parentWorld: THREE.Matrix4,
  worldDelta: THREE.Matrix4,
): LocalTransform {
  if (Math.abs(parentWorld.determinant()) < 1e-12) throw new Error("Objects cannot be transformed under a parent with zero scale.");
  return localTransformFromMatrix(parentWorld.clone().invert().multiply(worldDelta).multiply(initialWorld));
}

/** Computes every root's next local transform before callers mutate scene state. */
export function applyWorldDeltaToRoots<T extends TransformNode>(
  objects: T[],
  ids: string[],
  worldDelta: THREE.Matrix4,
): Map<string, LocalTransform> {
  const roots = selectedHierarchyRoots(objects, ids);
  const world = calculateWorldTransforms(objects);
  const results = new Map<string, LocalTransform>();
  for (const object of roots) {
    const parentWorld = object.parentId ? world.get(object.parentId) : new THREE.Matrix4();
    if (!parentWorld) throw new Error(`Scene object “${object.parentId}” was not found.`);
    results.set(object.id, applyWorldDeltaToLocalTransform(world.get(object.id)!, parentWorld, worldDelta));
  }
  return results;
}

/** Reparents selected roots while retaining their world matrices. */
export function reparentPreservingWorldTransforms<T extends TransformNode>(
  objects: T[],
  ids: string[],
  parentId: string | null,
  virtualParentWorld?: THREE.Matrix4,
): T[] {
  const roots = selectedHierarchyRoots(objects, ids);
  if (!roots.length) throw new Error("Select at least one object to reparent.");
  const world = calculateWorldTransforms(objects);
  const byId = new Map(objects.map(object => [object.id, object]));
  let parentWorld = virtualParentWorld ?? (parentId ? world.get(parentId) : undefined) ?? new THREE.Matrix4();
  if (parentId && !virtualParentWorld && !byId.has(parentId)) throw new Error(`Scene object “${parentId}” was not found.`);
  parentWorld = parentWorld.clone();
  const determinant = parentWorld.determinant();
  if (Math.abs(determinant) < 1e-12) throw new Error("Objects cannot be parented to a transform with zero scale.");
  const inverseParent = parentWorld.invert();
  const replacements = new Map<string, { parentId:string|null } & LocalTransform>();
  for (const object of roots) {
    let ancestor = parentId;
    while (ancestor) {
      if (ancestor === object.id) throw new Error("An object cannot be parented to itself or one of its descendants.");
      ancestor = byId.get(ancestor)?.parentId ?? null;
    }
    const local = inverseParent.clone().multiply(world.get(object.id)!);
    replacements.set(object.id, { parentId, ...localTransformFromMatrix(local) });
  }
  return objects.map(object => {
    const replacement = replacements.get(object.id);
    return replacement ? { ...object, ...replacement } : object;
  });
}
