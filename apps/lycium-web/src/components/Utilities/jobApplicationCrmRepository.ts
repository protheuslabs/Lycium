import {
  createEmptyJobCrmWorkspace,
  LEGACY_JOB_TRACKER_KEY,
  migrateLegacyJobTracker,
  parseJobCrmWorkspace,
  type JobCrmWorkspace,
} from "./jobApplicationCrmModel";

const DATABASE = "lycium-job-application-crm";
const DATABASE_VERSION = 1;
const WORKSPACE_STORE = "workspace";
const ATTACHMENT_STORE = "attachments";
const WORKSPACE_KEY = "primary";

export type JobCrmStoredAttachment = { id: string; blob: Blob; name: string; mimeType: string; size: number; createdAt: string };
export type JobApplicationCrmRepository = {
  loadWorkspace(): Promise<JobCrmWorkspace>;
  transactWorkspace<T>(update: (workspace: JobCrmWorkspace) => { workspace: JobCrmWorkspace; value: T }): Promise<T>;
  putAttachment(attachment: JobCrmStoredAttachment): Promise<void>;
  getAttachment(id: string): Promise<JobCrmStoredAttachment | null>;
  listAttachments(): Promise<JobCrmStoredAttachment[]>;
  deleteAttachment(id: string): Promise<void>;
  replaceAll(workspace: JobCrmWorkspace, attachments: JobCrmStoredAttachment[]): Promise<void>;
};

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not support IndexedDB. Your job-search data was not saved."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(WORKSPACE_STORE)) database.createObjectStore(WORKSPACE_STORE);
      if (!database.objectStoreNames.contains(ATTACHMENT_STORE)) database.createObjectStore(ATTACHMENT_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local Job CRM storage."));
    request.onblocked = () => reject(new Error("Job CRM storage is open in another tab. Close that tab and try again."));
  });
}

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function commitTransaction(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Job CRM transaction failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Job CRM transaction was cancelled."));
  });
}

/** IndexedDB keeps structured CRM state and local document Blobs separate but in the same origin. */
export const browserJobApplicationCrmRepository: JobApplicationCrmRepository = {
  async loadWorkspace() {
    const database = await openDatabase();
    const transaction = database.transaction(WORKSPACE_STORE, "readwrite");
    const store = transaction.objectStore(WORKSPACE_STORE);
    const current = await requestValue<unknown>(store.get(WORKSPACE_KEY));
    if (current) {
      const parsed = parseJobCrmWorkspace(current);
      if (JSON.stringify(parsed) !== JSON.stringify(current)) store.put(parsed, WORKSPACE_KEY);
      await commitTransaction(transaction); database.close(); return parsed;
    }
    let workspace = createEmptyJobCrmWorkspace();
    let migrated = false;
    try {
      const legacy = typeof localStorage !== "undefined" ? localStorage.getItem(LEGACY_JOB_TRACKER_KEY) : null;
      if (legacy) { workspace = migrateLegacyJobTracker(JSON.parse(legacy)); migrated = true; }
    } catch { /* Malformed legacy storage is preserved so users can recover it manually. */ }
    store.put(workspace, WORKSPACE_KEY);
    await commitTransaction(transaction); database.close();
    if (migrated) { try { localStorage.removeItem(LEGACY_JOB_TRACKER_KEY); } catch { /* Migration is already safely stored. */ } }
    return workspace;
  },
  async transactWorkspace<T>(update: (workspace: JobCrmWorkspace) => { workspace: JobCrmWorkspace; value: T }): Promise<T> {
    const database = await openDatabase();
    const transaction = database.transaction(WORKSPACE_STORE, "readwrite");
    const store = transaction.objectStore(WORKSPACE_STORE);
    let value!: unknown;
    let updateError: unknown;
    const request = store.get(WORKSPACE_KEY);
    request.onsuccess = () => {
      try {
        const current = request.result ? parseJobCrmWorkspace(request.result) : createEmptyJobCrmWorkspace();
        const result = update(current); value = result.value;
        store.put(parseJobCrmWorkspace(result.workspace), WORKSPACE_KEY);
      } catch (error) { updateError = error; transaction.abort(); }
    };
    try { await commitTransaction(transaction); }
    catch (error) { throw updateError ?? error; }
    finally { database.close(); }
    return value as T;
  },
  async putAttachment(attachment) {
    const database = await openDatabase(); const transaction = database.transaction(ATTACHMENT_STORE, "readwrite");
    transaction.objectStore(ATTACHMENT_STORE).put(attachment);
    await commitTransaction(transaction).finally(() => database.close());
  },
  async getAttachment(id) {
    const database = await openDatabase(); const transaction = database.transaction(ATTACHMENT_STORE, "readonly");
    const result = await requestValue<JobCrmStoredAttachment | undefined>(transaction.objectStore(ATTACHMENT_STORE).get(id));
    await commitTransaction(transaction).finally(() => database.close()); return result ?? null;
  },
  async listAttachments() {
    const database = await openDatabase(); const transaction = database.transaction(ATTACHMENT_STORE, "readonly");
    const result = await requestValue<JobCrmStoredAttachment[]>(transaction.objectStore(ATTACHMENT_STORE).getAll());
    await commitTransaction(transaction).finally(() => database.close()); return result;
  },
  async deleteAttachment(id) {
    const database = await openDatabase(); const transaction = database.transaction(ATTACHMENT_STORE, "readwrite");
    transaction.objectStore(ATTACHMENT_STORE).delete(id);
    await commitTransaction(transaction).finally(() => database.close());
  },
  async replaceAll(workspace, attachments) {
    const database = await openDatabase();
    const transaction = database.transaction([WORKSPACE_STORE, ATTACHMENT_STORE], "readwrite");
    const records = transaction.objectStore(WORKSPACE_STORE), files = transaction.objectStore(ATTACHMENT_STORE);
    records.put(parseJobCrmWorkspace(workspace), WORKSPACE_KEY); files.clear();
    for (const attachment of attachments) files.put(attachment);
    await commitTransaction(transaction).finally(() => database.close());
  },
};
