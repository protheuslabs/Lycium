import type { SandboxProject } from "./codePlaygroundHelpers";

const DATABASE_NAME = "lycium-code-studio";
const STORE_NAME = "projects";
const SNAPSHOT_STORE = "snapshots";
const PROJECTS_KEY = "lycium_code_sandbox_projects_v1";
let pendingProjectWrite: Promise<void> = Promise.resolve();

export interface SandboxSnapshot {
  id: string;
  projectId: string;
  projectName: string;
  createdAt: number;
  project: SandboxProject;
}

function openProjectDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 2);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
      if (!request.result.objectStoreNames.contains(SNAPSHOT_STORE)) request.result.createObjectStore(SNAPSHOT_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadSandboxProjects(): Promise<SandboxProject[] | null> {
  const database = await openProjectDatabase();
  const stored = await new Promise<SandboxProject[] | undefined>((resolve, reject) => {
    const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(PROJECTS_KEY);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  database.close();
  if (Array.isArray(stored) && stored.length) return stored;

  const legacyValue = localStorage.getItem(PROJECTS_KEY);
  if (!legacyValue) return null;
  const legacyProjects: unknown = JSON.parse(legacyValue);
  if (!Array.isArray(legacyProjects) || legacyProjects.length === 0) return null;
  await saveSandboxProjects(legacyProjects as SandboxProject[]);
  localStorage.removeItem(PROJECTS_KEY);
  return legacyProjects as SandboxProject[];
}

async function writeSandboxProjects(projects: SandboxProject[]): Promise<void> {
  const database = await openProjectDatabase();
  let changed: SandboxProject[] = [];
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const previous = store.get(PROJECTS_KEY);
    previous.onsuccess = () => {
      const existing = new Map<string, string>((Array.isArray(previous.result) ? previous.result as SandboxProject[] : [])
        .map(project => [project.id, JSON.stringify(project)]));
      changed = projects.filter(project => existing.get(project.id) !== JSON.stringify(project));
      store.put(projects, PROJECTS_KEY);
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
  for (const project of changed) await saveProjectSnapshot(project, false);
}

export function saveSandboxProjects(projects: SandboxProject[]): Promise<void> {
  const snapshot = structuredClone(projects);
  const write = pendingProjectWrite.then(() => writeSandboxProjects(snapshot));
  pendingProjectWrite = write.catch(() => undefined);
  return write;
}

export async function loadProjectSnapshots(projectId: string): Promise<SandboxSnapshot[]> {
  const database = await openProjectDatabase();
  const snapshots = await new Promise<SandboxSnapshot[]>((resolve, reject) => {
    const request = database.transaction(SNAPSHOT_STORE, "readonly").objectStore(SNAPSHOT_STORE).get(projectId);
    request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : []);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return snapshots.sort((left, right) => right.createdAt - left.createdAt);
}

export async function saveProjectSnapshot(project: SandboxProject, force = true): Promise<void> {
  const database = await openProjectDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
    const store = transaction.objectStore(SNAPSHOT_STORE);
    const request = store.get(project.id);
    request.onsuccess = () => {
      const previous = Array.isArray(request.result) ? request.result as SandboxSnapshot[] : [];
      const latest = previous[previous.length - 1];
      if (latest && JSON.stringify(latest.project) === JSON.stringify(project)) return;
      if (!force && latest && Date.now() - latest.createdAt < 120_000) return;
      const snapshot: SandboxSnapshot = { id: crypto.randomUUID(), projectId: project.id, projectName: project.name, createdAt: Date.now(), project: structuredClone(project) };
      store.put([...previous, snapshot].slice(-10), project.id);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
}

export async function deleteProjectSnapshots(projectId: string): Promise<void> {
  const database = await openProjectDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(SNAPSHOT_STORE, "readwrite");
    transaction.objectStore(SNAPSHOT_STORE).delete(projectId);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  database.close();
}
