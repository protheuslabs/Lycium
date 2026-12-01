import { parseSlideshow, serializeSlideshow, type SlideshowDocument } from "./slideshowModel";

const DATABASE = "lycium-document-library-v1", STORE = "presentations", LEGACY_KEY = "lycium-slideshow-v1:default";
export type SavedPresentation = { id: string; title: string; updatedAt: string; document: SlideshowDocument };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { const db = request.result; if (!db.objectStoreNames.contains(STORE)) { const store = db.createObjectStore(STORE, { keyPath: "id" }); store.createIndex("updatedAt", "updatedAt"); } };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the presentation library."));
  });
}

async function access<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  try { return await new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = action(transaction.objectStore(STORE));
    let result: T;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error ?? new Error("The presentation library request failed."));
    transaction.oncomplete = () => resolve(result!);
    transaction.onerror = () => reject(transaction.error ?? new Error("The presentation library transaction failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("The presentation library transaction was aborted."));
  }); }
  finally { db.close(); }
}

export async function listPresentations(): Promise<SavedPresentation[]> {
  const values = await access<SavedPresentation[]>("readonly", store => store.getAll());
  if (values.length) return values.map(item => ({ ...item, document: parseSlideshow(item.document) })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return [];
    const document = parseSlideshow(JSON.parse(raw)), item = { id: document.id, title: document.title, updatedAt: new Date().toISOString(), document };
    await savePresentation(document, item.updatedAt);
    localStorage.removeItem(LEGACY_KEY);
    return [item];
  } catch { return []; }
}

export async function getPresentation(id: string): Promise<SlideshowDocument | null> {
  const value = await access<SavedPresentation | undefined>("readonly", store => store.get(id));
  return value ? parseSlideshow(value.document) : null;
}

export async function savePresentation(document: SlideshowDocument, updatedAt = new Date().toISOString()): Promise<void> {
  const valid = parseSlideshow(JSON.parse(serializeSlideshow(document)));
  await access<IDBValidKey>("readwrite", store => store.put({ id: valid.id, title: valid.title, updatedAt, document: valid } satisfies SavedPresentation));
}

export async function deletePresentation(id: string): Promise<void> { await access<undefined>("readwrite", store => store.delete(id)); }
export async function duplicatePresentation(id: string): Promise<SlideshowDocument> {
  const source = await getPresentation(id);
  if (!source) throw new Error("Presentation was not found.");
  const copy = parseSlideshow({ ...source, id: crypto.randomUUID(), title: `${source.title} copy`, slides: source.slides.map(slide => ({ ...slide, id: crypto.randomUUID(), objects: slide.objects.map(object => ({ ...object, id: crypto.randomUUID(), instanceId: crypto.randomUUID() })) })) });
  await savePresentation(copy);
  return copy;
}
