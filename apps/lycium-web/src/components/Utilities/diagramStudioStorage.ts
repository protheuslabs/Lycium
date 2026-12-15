import { parseDiagramDocument, type DiagramDocument, type DiagramKind } from "./diagramStudioModel";

const DATABASE = "lycium-diagram-workspaces";
const STORE = "documents";

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide IndexedDB. Export your diagram to keep a copy."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open diagram storage."));
    request.onblocked = () => reject(new Error("Diagram storage is busy in another tab. Close the other tab and retry."));
  });
}

export async function saveDiagramDocument(input: DiagramDocument): Promise<DiagramDocument> {
  const document = parseDiagramDocument({ ...input, updatedAt: new Date().toISOString() }, input.kind);
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, "readwrite");
    const done = new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error ?? new Error("Could not save diagram.")); tx.onabort = () => reject(tx.error ?? new Error("Diagram save was cancelled.")); });
    tx.objectStore(STORE).put(document);
    await done;
    return document;
  } finally { db.close(); }
}

export async function listDiagramDocuments(kind: DiagramKind): Promise<DiagramDocument[]> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, "readonly");
    const result = await new Promise<unknown[]>((resolve, reject) => { const request = tx.objectStore(STORE).getAll(); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    return result.map((record) => parseDiagramDocument(record)).filter((document) => document.kind === kind).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally { db.close(); }
}

export async function deleteDiagramDocument(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(STORE, "readwrite");
    await new Promise<void>((resolve, reject) => { tx.oncomplete = () => resolve(); tx.onerror = () => reject(tx.error ?? new Error("Could not delete diagram.")); tx.objectStore(STORE).delete(id); });
  } finally { db.close(); }
}
