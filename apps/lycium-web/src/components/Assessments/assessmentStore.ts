import { parseAssessmentDocument, serializeAssessment, type AssessmentDocument } from "./assessmentModel";

const DATABASE = "lycium-assessment-library-v1";
const DOCUMENTS = "assessments";
const REVISIONS = "assessment-revisions";
export type SavedAssessment = { id: string; title: string; updatedAt: string; document: AssessmentDocument };
export type AssessmentRevision = { assessmentId: string; revision: number; savedAt: string; document: AssessmentDocument };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOCUMENTS)) db.createObjectStore(DOCUMENTS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(REVISIONS)) db.createObjectStore(REVISIONS, { keyPath: ["assessmentId", "revision"] });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open Assessments storage."));
  });
}

async function transact<T>(mode: IDBTransactionMode, run: (transaction: IDBTransaction) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction([DOCUMENTS, REVISIONS], mode);
      const request = run(transaction);
      let result: T;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(request.error ?? new Error("Assessment storage request failed."));
      transaction.oncomplete = () => resolve(result!);
      transaction.onerror = () => reject(transaction.error ?? new Error("Assessment storage transaction failed."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Assessment storage transaction was aborted."));
    });
  } finally { db.close(); }
}

export async function listAssessments(): Promise<SavedAssessment[]> {
  const rows = await transact<SavedAssessment[]>("readonly", transaction => transaction.objectStore(DOCUMENTS).getAll());
  return rows.map(row => ({ ...row, document: parseAssessmentDocument(row.document) })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getAssessment(id: string, revision?: number): Promise<AssessmentDocument | null> {
  const row = await transact<SavedAssessment | AssessmentRevision | undefined>("readonly", transaction =>
    revision === undefined ? transaction.objectStore(DOCUMENTS).get(id) : transaction.objectStore(REVISIONS).get([id, revision]),
  );
  return row ? parseAssessmentDocument(row.document) : null;
}

export async function saveAssessment(input: AssessmentDocument): Promise<AssessmentDocument> {
  const draft = parseAssessmentDocument(JSON.parse(serializeAssessment(input)));
  const db = await openDatabase();
  try {
    return await new Promise<AssessmentDocument>((resolve, reject) => {
      const transaction = db.transaction([DOCUMENTS, REVISIONS], "readwrite");
      const documents = transaction.objectStore(DOCUMENTS);
      let saved: AssessmentDocument;
      const request = documents.get(draft.id);
      request.onsuccess = () => {
        const previous = request.result as SavedAssessment | undefined;
        const comparable = { ...draft, revision: previous?.document.revision ?? 0 };
        const unchanged = previous && serializeAssessment(previous.document) === serializeAssessment(comparable);
        const revision = unchanged ? previous.document.revision : (previous?.document.revision ?? 0) + 1;
        saved = parseAssessmentDocument({ ...draft, revision });
        const now = new Date().toISOString();
        documents.put({ id: saved.id, title: saved.title, updatedAt: now, document: saved } satisfies SavedAssessment);
        if (!unchanged) transaction.objectStore(REVISIONS).put({ assessmentId: saved.id, revision, savedAt: now, document: saved } satisfies AssessmentRevision);
      };
      transaction.oncomplete = () => resolve(saved);
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save assessment."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Assessment save was aborted."));
    });
  } finally { db.close(); }
}

export async function importAssessment(input: unknown): Promise<AssessmentDocument> {
  const document = parseAssessmentDocument(input);
  if (await getAssessment(document.id)) document.id = crypto.randomUUID();
  document.revision = 0;
  return saveAssessment(document);
}

export async function deleteAssessment(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction([DOCUMENTS, REVISIONS], "readwrite");
      transaction.objectStore(DOCUMENTS).delete(id);
      const request = transaction.objectStore(REVISIONS).openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if ((cursor.value as AssessmentRevision).assessmentId === id) cursor.delete();
        cursor.continue();
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not delete assessment."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Assessment deletion was aborted."));
    });
  } finally { db.close(); }
}

export async function duplicateAssessment(id: string): Promise<AssessmentDocument> {
  const source = await getAssessment(id);
  if (!source) throw new Error("Assessment was not found.");
  return saveAssessment({ ...source, id: crypto.randomUUID(), revision: 0, title: `${source.title} copy`, tasks: source.tasks.map(task => ({ ...task, id: crypto.randomUUID() })) });
}
