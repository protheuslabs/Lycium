import { parseThreeDStudioDocument, type ThreeDStudioDocument } from "./threeDStudioModel";

const DATABASE = "lycium-3d-studio-library-v1";
const STORE = "scenes";
export const THREE_D_SCENE_LIMIT = 25 * 1024 * 1024;
export type SavedScene = { id: string; title: string; updatedAt: string; document: ThreeDStudioDocument };

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide local project storage."));
  return new Promise((resolve,reject) => {
    const request = indexedDB.open(DATABASE,1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE,{keyPath:"id"}); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open 3D Studio storage."));
    request.onblocked = () => reject(new Error("3D Studio storage is open in another tab. Close that tab and retry."));
  });
}

function transactionResult<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDatabase().then(db => new Promise<T>((resolve,reject) => {
    try {
      const transaction = db.transaction(STORE,mode); const request = action(transaction.objectStore(STORE)); let result: T;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error ?? new Error("3D Studio storage request failed."));
      transaction.oncomplete = () => { db.close(); resolve(result!); };
      transaction.onerror = () => { db.close(); reject(transaction.error ?? new Error("3D Studio storage transaction failed.")); };
      transaction.onabort = () => { db.close(); reject(transaction.error ?? new Error("3D Studio storage transaction was cancelled.")); };
    } catch (error) { db.close(); reject(error); }
  }));
}

export async function listThreeDScenes(): Promise<SavedScene[]> {
  const values = await transactionResult<SavedScene[]>("readonly",store => store.getAll());
  return values.map(value => ({ ...value, document: parseThreeDStudioDocument(value.document) })).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getThreeDScene(id: string): Promise<ThreeDStudioDocument | null> {
  const value = await transactionResult<SavedScene | undefined>("readonly",store => store.get(id));
  return value ? parseThreeDStudioDocument(value.document) : null;
}

export async function saveThreeDScene(input: ThreeDStudioDocument): Promise<ThreeDStudioDocument> {
  const document = parseThreeDStudioDocument(JSON.parse(JSON.stringify(input)));
  if (new TextEncoder().encode(JSON.stringify(document)).byteLength > THREE_D_SCENE_LIMIT) throw new Error("This scene is larger than the 25 MB local project limit.");
  const updatedAt = new Date().toISOString();
  document.updatedAt = updatedAt;
  await transactionResult<IDBValidKey>("readwrite",store => store.put({ id: document.id, title: document.title, updatedAt, document } satisfies SavedScene));
  return document;
}

export async function deleteThreeDScene(id: string): Promise<void> {
  await transactionResult<undefined>("readwrite",store => store.delete(id));
}

export async function duplicateThreeDScene(id: string): Promise<ThreeDStudioDocument> {
  const source = await getThreeDScene(id);
  if (!source) throw new Error("Scene was not found.");
  const objectIds = new Map(source.objects.map(object => [object.id,crypto.randomUUID()]));
  const copy = parseThreeDStudioDocument({ ...source, id: crypto.randomUUID(), title: `${source.title} copy`, objects: source.objects.map(object => ({ ...object, id: objectIds.get(object.id)!, parentId: object.parentId ? objectIds.get(object.parentId) ?? null : null })) });
  return saveThreeDScene(copy);
}

export async function importThreeDScene(input: unknown): Promise<ThreeDStudioDocument> {
  const document = parseThreeDStudioDocument(input);
  if (await getThreeDScene(document.id)) document.id = crypto.randomUUID();
  document.updatedAt = new Date().toISOString();
  return saveThreeDScene(document);
}
