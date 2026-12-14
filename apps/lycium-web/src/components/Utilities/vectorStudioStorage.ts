import { parseVectorDocument, type VectorStudioDocument } from "./vectorStudioModel";

const DATABASE = "lycium-vector-studio";
const STORE = "documents";

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Vector Studio storage request failed."));
  });
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide IndexedDB. Export your design to keep a copy."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open Vector Studio storage."));
    request.onblocked = () => reject(new Error("Vector Studio storage is busy in another tab. Close the other tab and retry."));
  });
}

export async function saveVectorDocument(input: VectorStudioDocument): Promise<VectorStudioDocument> {
  const document = parseVectorDocument({ ...input, updatedAt: new Date().toISOString() });
  const db = await openDatabase();
  try {
    const transaction = db.transaction(STORE, "readwrite");
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save the vector design."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Saving the vector design was cancelled."));
    });
    await requestResult(transaction.objectStore(STORE).put(document));
    await done;
    return document;
  } finally { db.close(); }
}

export async function listVectorDocuments(kind?: VectorStudioDocument["kind"]): Promise<VectorStudioDocument[]> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(STORE, "readonly");
    const done = new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    const values = await requestResult<unknown[]>(transaction.objectStore(STORE).getAll());
    await done;
    return values.map(parseVectorDocument).filter((document) => kind === undefined || document.kind === kind).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  } finally { db.close(); }
}

export async function getVectorDocument(id: string): Promise<VectorStudioDocument | null> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(STORE, "readonly");
    const done = new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    const value = await requestResult<unknown | undefined>(transaction.objectStore(STORE).get(id));
    await done;
    return value ? parseVectorDocument(value) : null;
  } finally { db.close(); }
}

export async function deleteVectorDocument(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(STORE, "readwrite");
    const done = new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    transaction.objectStore(STORE).delete(id);
    await done;
  } finally { db.close(); }
}
