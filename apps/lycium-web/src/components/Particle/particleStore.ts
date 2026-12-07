import { parseParticleDocument, type ParticleStudioDocument } from "./particleModel";

const DATABASE = "lycium-particle-library-v1", STORE = "experiments";
export type SavedParticleExperiment = { id: string; title: string; updatedAt: string; document: ParticleStudioDocument };

function request<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DATABASE, 1);
    open.onupgradeneeded = () => { if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE, { keyPath: "id" }); };
    open.onerror = () => reject(open.error ?? new Error("Could not open the Particle Studio library."));
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction(STORE, mode), result = action(tx.objectStore(STORE));
        result.onsuccess = () => resolve(result.result);
        result.onerror = () => reject(result.error ?? new Error("Particle Studio library request failed."));
        tx.onabort = () => reject(tx.error ?? new Error("Particle Studio library transaction was aborted."));
        tx.onerror = () => reject(tx.error ?? new Error("Particle Studio library transaction failed."));
        tx.oncomplete = () => db.close();
      } catch (error) { db.close(); reject(error); }
    };
  });
}

export async function listParticleExperiments(): Promise<SavedParticleExperiment[]> {
  const values = await request<SavedParticleExperiment[]>("readonly", store => store.getAll());
  return values.map(item => ({ ...item, document: parseParticleDocument(item.document) })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export async function getParticleExperiment(id: string): Promise<ParticleStudioDocument | null> {
  const value = await request<SavedParticleExperiment | undefined>("readonly", store => store.get(id));
  return value ? parseParticleDocument(value.document) : null;
}
export async function saveParticleExperiment(document: ParticleStudioDocument): Promise<void> {
  const valid = parseParticleDocument(JSON.parse(JSON.stringify(document)));
  await request<IDBValidKey>("readwrite", store => store.put({ id: valid.id, title: valid.title, updatedAt: new Date().toISOString(), document: valid } satisfies SavedParticleExperiment));
}
export async function deleteParticleExperiment(id: string): Promise<void> { await request<undefined>("readwrite", store => store.delete(id)); }
export async function duplicateParticleExperiment(id: string): Promise<ParticleStudioDocument> {
  const source = await getParticleExperiment(id);
  if (!source) throw new Error("Experiment was not found.");
  const copy = parseParticleDocument({ ...source, id: crypto.randomUUID(), title: `${source.title} copy` });
  await saveParticleExperiment(copy);
  return copy;
}
