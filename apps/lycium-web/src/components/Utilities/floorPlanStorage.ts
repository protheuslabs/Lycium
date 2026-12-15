import { validateFloorPlan, type FloorPlanDocument } from "./floorPlanModel";

const DATABASE = "lycium-floor-plans-v1";
const STORE = "plans";
export type SavedFloorPlan = { id: string; title: string; updatedAt: string; document: FloorPlanDocument };

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide IndexedDB storage. Export your floor plan to keep a copy."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open Floor Plan Designer storage."));
    request.onblocked = () => reject(new Error("Floor Plan Designer storage is open in another tab. Close that tab and retry."));
  });
}

function request<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDatabase().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = operation(tx.objectStore(STORE));
    let result: T;
    req.onsuccess = () => { result = req.result; };
    req.onerror = () => reject(req.error ?? new Error("Floor plan storage request failed."));
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Floor plan storage transaction failed.")); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Floor plan storage transaction was aborted.")); };
  }));
}

export async function listFloorPlans(): Promise<SavedFloorPlan[]> {
  const records = await request("readonly", store => store.getAll()) as SavedFloorPlan[];
  return records.filter(record => {
    try { validateFloorPlan(record.document); return true; } catch { return false; }
  }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function saveFloorPlan(document: FloorPlanDocument): Promise<IDBValidKey> {
  const valid = validateFloorPlan(document);
  return request("readwrite", store => store.put({ id: valid.id, title: valid.title, updatedAt: valid.updatedAt, document: valid }));
}

export function loadFloorPlan(id: string): Promise<SavedFloorPlan | undefined> {
  return request("readonly", store => store.get(id)) as Promise<SavedFloorPlan | undefined>;
}
