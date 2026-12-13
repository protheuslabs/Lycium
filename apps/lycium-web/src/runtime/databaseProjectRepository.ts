export type DatabaseQueryTab = {
  id: string;
  name: string;
  sql: string;
  tableRef?: { schema: string; table: string };
  tableFilter?: { column: string; value: string };
};

export type DatabaseProject = {
  id: string;
  name: string;
  engine: "postgres-wasm";
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string;
  queryTabs: DatabaseQueryTab[];
  activeQueryTabId: string;
};

const DATABASE_NAME = "lycium-database-studio-projects";
const STORE_NAME = "projects";
let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new Error("This browser does not provide IndexedDB storage."));
  }
  if (databasePromise) return databasePromise;

  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open database project storage."));
    request.onblocked = () => reject(new Error("Database project storage is blocked by another Lycium tab."));
  });
  const cached = opening.catch((error: unknown) => {
    databasePromise = null;
    throw error;
  });
  databasePromise = cached;
  return cached;
}

function transactionComplete(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Database project storage transaction was aborted."));
    transaction.onerror = () => reject(transaction.error ?? new Error("Database project storage transaction failed."));
  });
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not read database project storage."));
  });
}

export async function listDatabaseProjects(): Promise<DatabaseProject[]> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readonly");
  const request = transaction.objectStore(STORE_NAME).getAll() as IDBRequest<DatabaseProject[]>;
  const projects = await requestValue(request);
  await transactionComplete(transaction);
  return projects.sort((left, right) => right.lastOpenedAt.localeCompare(left.lastOpenedAt));
}

export async function createDatabaseProject(name: string): Promise<DatabaseProject> {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("Enter a name for this database.");
  if (trimmedName.length > 80) throw new Error("Database names must be 80 characters or fewer.");

  const now = new Date().toISOString();
  const tabId = crypto.randomUUID();
  const project: DatabaseProject = {
    id: crypto.randomUUID(),
    name: trimmedName,
    engine: "postgres-wasm",
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: now,
    queryTabs: [{ id: tabId, name: "Query 1.sql", sql: "SELECT version();" }],
    activeQueryTabId: tabId,
  };

  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).add(project);
  await transactionComplete(transaction);
  return project;
}

export async function saveDatabaseProject(project: DatabaseProject): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).put({ ...project, updatedAt: new Date().toISOString() });
  await transactionComplete(transaction);
}

export async function deleteDatabaseProject(projectId: string): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(STORE_NAME, "readwrite");
  transaction.objectStore(STORE_NAME).delete(projectId);
  await transactionComplete(transaction);
}

export async function markDatabaseProjectOpened(project: DatabaseProject): Promise<DatabaseProject> {
  const updated = { ...project, lastOpenedAt: new Date().toISOString() };
  await saveDatabaseProject(updated);
  return updated;
}
