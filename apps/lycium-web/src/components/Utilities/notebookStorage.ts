import { getNotebookFolder, getNotebookTitle, NOTEBOOK_FILE_LIMIT, NOTEBOOK_IMPORT_LIMIT, type NotebookDataFile, type NotebookDocument } from "./notebookModel";

const DATABASE_NAME = "lycium-notebook-studio";
const DATABASE_VERSION = 1;
const NOTEBOOKS = "notebooks";
const FILES = "files";

export type NotebookSummary = { id: string; title: string; folder: string; updatedAt: string };

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide IndexedDB storage."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(NOTEBOOKS)) db.createObjectStore(NOTEBOOKS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(FILES)) {
        const files = db.createObjectStore(FILES, { keyPath: "id" });
        files.createIndex("notebookId", "notebookId", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open notebook storage."));
    request.onblocked = () => reject(new Error("Notebook storage is busy in another Lycium tab. Close the other tab and try again."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Notebook storage operation failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Notebook storage operation was cancelled."));
  });
}

async function storeRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Notebook storage request failed."));
  });
}

export async function listNotebooks(): Promise<NotebookSummary[]> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(NOTEBOOKS, "readonly");
    const done = transactionDone(transaction);
    const rows = await storeRequest<NotebookDocument[]>(transaction.objectStore(NOTEBOOKS).getAll());
    await done;
    return rows.map(notebook => {
      const lycium = notebook.metadata.lycium;
      const updatedAt = lycium && typeof lycium === "object" && "updatedAt" in lycium && typeof lycium.updatedAt === "string" ? lycium.updatedAt : "";
      return { id: notebook.id, title: getNotebookTitle(notebook), folder: getNotebookFolder(notebook), updatedAt };
    }).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  } finally {
    db.close();
  }
}

export async function getNotebook(id: string): Promise<NotebookDocument | undefined> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(NOTEBOOKS, "readonly");
    const done = transactionDone(transaction);
    const result = await storeRequest<NotebookDocument | undefined>(transaction.objectStore(NOTEBOOKS).get(id));
    await done;
    return result;
  } finally {
    db.close();
  }
}

export async function saveNotebook(notebook: NotebookDocument): Promise<NotebookDocument> {
  if (new TextEncoder().encode(JSON.stringify(notebook)).byteLength > NOTEBOOK_IMPORT_LIMIT) {
    throw new Error("Notebook documents are limited to 25 MB. Clear large outputs or export a copy before continuing.");
  }
  const db = await openDatabase();
  const updated: NotebookDocument = {
    ...notebook,
    metadata: {
      ...notebook.metadata,
      lycium: {
        ...(notebook.metadata.lycium && typeof notebook.metadata.lycium === "object" ? notebook.metadata.lycium : {}),
        id: notebook.id,
        title: getNotebookTitle(notebook),
        folder: getNotebookFolder(notebook),
        updatedAt: new Date().toISOString(),
      },
    },
  };
  try {
    const transaction = db.transaction(NOTEBOOKS, "readwrite");
    const done = transactionDone(transaction);
    transaction.objectStore(NOTEBOOKS).put(updated);
    await done;
    return updated;
  } finally {
    db.close();
  }
}

export async function deleteNotebook(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction([NOTEBOOKS, FILES], "readwrite");
    transaction.objectStore(NOTEBOOKS).delete(id);
    const files = transaction.objectStore(FILES).index("notebookId");
    const cursorRequest = files.openKeyCursor(IDBKeyRange.only(id));
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (cursor) {
        transaction.objectStore(FILES).delete(cursor.primaryKey);
        cursor.continue();
      }
    };
    await transactionDone(transaction);
  } finally {
    db.close();
  }
}

export async function saveNotebookFile(notebookId: string, file: File, name = file.name): Promise<NotebookDataFile> {
  if (file.size > NOTEBOOK_FILE_LIMIT) throw new Error("Data files are limited to 25 MB each.");
  const safeName = name.replace(/[\\/\0]/g, "_").trim().slice(0, 120);
  if (!safeName || safeName === "." || safeName === "..") throw new Error("Choose a valid file name.");
  const id = `${notebookId}:${safeName}`;
  const record: NotebookDataFile = { id, notebookId, name: safeName, type: file.type || "application/octet-stream", size: file.size, updatedAt: new Date().toISOString(), blob: file.slice(0, file.size, file.type) };
  const db = await openDatabase();
  try {
    const transaction = db.transaction(FILES, "readwrite");
    const done = transactionDone(transaction);
    transaction.objectStore(FILES).put(record);
    await done;
    return record;
  } finally {
    db.close();
  }
}

export async function listNotebookFiles(notebookId: string): Promise<NotebookDataFile[]> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(FILES, "readonly");
    const done = transactionDone(transaction);
    const rows = await storeRequest<NotebookDataFile[]>(transaction.objectStore(FILES).index("notebookId").getAll(IDBKeyRange.only(notebookId)));
    await done;
    return rows.sort((left, right) => left.name.localeCompare(right.name));
  } finally {
    db.close();
  }
}

export async function deleteNotebookFile(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(FILES, "readwrite");
    transaction.objectStore(FILES).delete(id);
    await transactionDone(transaction);
  } finally {
    db.close();
  }
}

export async function renameNotebookFile(record: NotebookDataFile, name: string): Promise<NotebookDataFile> {
  const safeName = name.replace(/[\\/\0]/g, "_").trim().slice(0, 120);
  if (!safeName || safeName === "." || safeName === "..") throw new Error("Choose a valid file name.");
  const id = `${record.notebookId}:${safeName}`;
  if (id === record.id) return record;
  const updated = { ...record, id, name: safeName, updatedAt: new Date().toISOString() };
  const db = await openDatabase();
  try {
    const transaction = db.transaction(FILES, "readwrite");
    const done = transactionDone(transaction);
    const store = transaction.objectStore(FILES);
    let collision = false;
    const existingRequest = store.get(id);
    existingRequest.onsuccess = () => {
      if (existingRequest.result) {
        collision = true;
        return;
      }
      store.put(updated);
      store.delete(record.id);
    };
    await done;
    if (collision) throw new Error(`A project file named “${safeName}” already exists.`);
    return updated;
  } finally {
    db.close();
  }
}
