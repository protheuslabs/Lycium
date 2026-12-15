import { parseWebsiteProject, type WebsiteProject } from "./websiteStudioModel";

const DATABASE = "lycium-website-studio";
const STORE = "projects";

interface StoredWebsiteProject {
  id: string;
  project: WebsiteProject;
  updatedAt: string;
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide IndexedDB for Website Studio projects."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" }); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open Website Studio project storage."));
    request.onblocked = () => reject(new Error("Website Studio project storage is busy in another tab."));
  });
}

export async function listWebsiteProjects(): Promise<WebsiteProject[]> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(STORE, "readonly");
    const request = transaction.objectStore(STORE).getAll() as IDBRequest<StoredWebsiteProject[]>;
    const records = await new Promise<StoredWebsiteProject[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Could not read Website Studio projects."));
    });
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not finish reading Website Studio projects."));
    });
    await done;
    return records
      .filter((record) => record && record.id === record.project?.id)
      .map((record) => ({ project: parseWebsiteProject(record.project), updatedAt: record.updatedAt }))
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .map(({ project }) => project);
  } finally { db.close(); }
}

export async function saveWebsiteProject(input: WebsiteProject): Promise<WebsiteProject> {
  const project = parseWebsiteProject(input);
  const db = await openDatabase();
  try {
    const transaction = db.transaction(STORE, "readwrite");
    const done = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save the Website Studio project."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Saving the Website Studio project was cancelled."));
    });
    transaction.objectStore(STORE).put({ id: project.id, project, updatedAt: new Date().toISOString() } satisfies StoredWebsiteProject);
    await done;
    return project;
  } finally { db.close(); }
}
