import { validateFinancialModel, type FinancialModelDocument } from "./financialModelingModel";

const DATABASE = "lycium-financial-models-v1";
const STORE = "models";
export type SavedFinancialModel = { id: string; title: string; updatedAt: string; document: FinancialModelDocument };

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide IndexedDB storage. Export the model to keep a copy."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open Financial Modeling storage."));
    request.onblocked = () => reject(new Error("Financial Modeling storage is open in another tab. Close that tab and retry."));
  });
}
function transact<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDatabase().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode); const req = work(tx.objectStore(STORE));
    let result: T;
    req.onsuccess = () => { result = req.result; };
    req.onerror = () => reject(req.error ?? new Error("Financial model storage request failed."));
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error ?? new Error("Financial model storage transaction failed.")); };
    tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Financial model storage transaction was aborted.")); };
  }));
}
export async function listFinancialModels(): Promise<SavedFinancialModel[]> {
  const records = await transact("readonly", store => store.getAll()) as SavedFinancialModel[];
  return records.filter(record => { try { validateFinancialModel(record.document); return true; } catch { return false; } }).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
}
export function loadFinancialModel(id: string): Promise<SavedFinancialModel | undefined> {
  return transact("readonly", store => store.get(id)) as Promise<SavedFinancialModel | undefined>;
}
export function saveFinancialModel(document: FinancialModelDocument): Promise<IDBValidKey> {
  const valid = validateFinancialModel(document);
  return transact("readwrite", store => store.put({ id: valid.id, title: valid.title, updatedAt: valid.updatedAt, document: valid }));
}
