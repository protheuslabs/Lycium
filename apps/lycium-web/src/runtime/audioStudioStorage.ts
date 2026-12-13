import { Zip, ZipPassThrough, strToU8, strFromU8, unzipSync } from "fflate";
import { parseAudioProject, type AudioProject } from "./audioStudioModel";

const DATABASE_NAME = "lycium-audio-studio";
const DATABASE_VERSION = 1;
const PROJECTS = "projects";
const ASSETS = "assets";
const ARCHIVE_FORMAT = "lycium-audio-archive";
const ARCHIVE_FILE_LIMIT = 512 * 1024 * 1024;
const FILE_CHUNK_SIZE = 1024 * 1024;

export type AudioProjectSummary = { id: string; name: string; updatedAt: string; assetCount: number; clipCount: number };
export type AudioProjectBundle = { project: AudioProject; assets: Map<string, Blob> };
export type AudioArchiveProgress = (progress: number) => void;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("This browser does not provide local project storage. Export a project archive to keep your work."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS, { keyPath: "id" });
      if (!db.objectStoreNames.contains(ASSETS)) {
        const assets = db.createObjectStore(ASSETS, { keyPath: "key" });
        assets.createIndex("projectId", "projectId", { unique: false });
      }
    };
    request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
    request.onerror = () => reject(request.error ?? new Error("Could not open Audio Studio local storage."));
    request.onblocked = () => reject(new Error("Audio Studio storage is open in another tab. Close the other tab and try again."));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Audio Studio storage failed."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Audio Studio storage was cancelled."));
  });
}

function storeRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Audio Studio storage request failed."));
  });
}

function storageError(error: unknown): Error {
  if (error instanceof DOMException && (error.name === "QuotaExceededError" || error.name === "UnknownError")) {
    return new Error("Browser storage is full. Export a .lycium-audio.zip backup, remove unused projects, or free browser storage, then save again.");
  }
  return error instanceof Error ? error : new Error("Could not save the audio project.");
}

export async function listAudioProjects(): Promise<AudioProjectSummary[]> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction(PROJECTS, "readonly");
    const done = transactionDone(transaction);
    const projects = await storeRequest<AudioProject[]>(transaction.objectStore(PROJECTS).getAll());
    await done;
    return projects.map(project => ({ id: project.id, name: project.name, updatedAt: project.updatedAt, assetCount: project.assets.length, clipCount: project.clips.length })).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } finally { db.close(); }
}

export async function loadAudioProject(id: string): Promise<AudioProjectBundle | undefined> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction([PROJECTS, ASSETS], "readonly");
    const done = transactionDone(transaction);
    const projectPromise = storeRequest<AudioProject | undefined>(transaction.objectStore(PROJECTS).get(id));
    const recordsPromise = storeRequest<Array<{ key: string; projectId: string; assetId: string; blob: Blob }>>(transaction.objectStore(ASSETS).index("projectId").getAll(IDBKeyRange.only(id)));
    const [project, records] = await Promise.all([projectPromise, recordsPromise]);
    await done;
    if (!project) return undefined;
    const assets = new Map(records.map(record => [record.assetId, record.blob]));
    if (project.assets.some(asset => !assets.has(asset.id))) throw new Error("This saved project is missing original audio. Restore a project archive or reimport the source files.");
    return { project: parseAudioProject(project), assets };
  } finally { db.close(); }
}

export async function saveAudioProject(project: AudioProject, assetBlobs: ReadonlyMap<string, Blob>): Promise<AudioProject> {
  const validated = parseAudioProject(project);
  for (const asset of validated.assets) if (!assetBlobs.has(asset.id)) throw new Error(`Original audio “${asset.fileName}” is unavailable. Save was stopped to protect the project.`);
  const updated = { ...validated, updatedAt: new Date().toISOString() };
  const db = await openDatabase();
  try {
    const transaction = db.transaction([PROJECTS, ASSETS], "readwrite");
    const done = transactionDone(transaction);
    const projectStore = transaction.objectStore(PROJECTS);
    const assetStore = transaction.objectStore(ASSETS);
    projectStore.put(updated);
    const keep = new Set(updated.assets.map(asset => `${updated.id}/${asset.id}`));
    const cursorRequest = assetStore.index("projectId").openCursor(IDBKeyRange.only(updated.id));
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      if (!keep.has(String(cursor.primaryKey))) cursor.delete();
      cursor.continue();
    };
    for (const [assetId, blob] of assetBlobs) {
      if (!updated.assets.some(asset => asset.id === assetId)) continue;
      assetStore.put({ key: `${updated.id}/${assetId}`, projectId: updated.id, assetId, blob: blob.slice(0, blob.size, blob.type) });
    }
    await done;
    return updated;
  } catch (error) { throw storageError(error); }
  finally { db.close(); }
}

export async function duplicateAudioProject(project: AudioProject, assetBlobs: ReadonlyMap<string, Blob>, id: string): Promise<AudioProject> {
  const copy = { ...parseAudioProject(project), id, name: `${project.name} copy`, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  return saveAudioProject(copy, assetBlobs);
}

export async function deleteAudioProject(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const transaction = db.transaction([PROJECTS, ASSETS], "readwrite");
    transaction.objectStore(PROJECTS).delete(id);
    const request = transaction.objectStore(ASSETS).index("projectId").openKeyCursor(IDBKeyRange.only(id));
    request.onsuccess = () => { const cursor = request.result; if (cursor) { transaction.objectStore(ASSETS).delete(cursor.primaryKey); cursor.continue(); } };
    await transactionDone(transaction);
  } finally { db.close(); }
}

function safeAssetPath(id: string): string {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) throw new Error("Project contains an invalid audio asset identifier.");
  return `assets/${id}.bin`;
}

/** Streams original files into an uncompressed ZIP to avoid copying the entire project into one JS buffer. */
export async function createAudioProjectArchive(project: AudioProject, assetBlobs: ReadonlyMap<string, Blob>, onProgress?: AudioArchiveProgress): Promise<Blob> {
  const validated = parseAudioProject(project);
  const totalBytes = validated.assets.reduce((total, asset) => total + asset.byteLength, 0);
  if (totalBytes > ARCHIVE_FILE_LIMIT) throw new Error("Project assets exceed the 512 MB portable archive limit. Export selected audio as WAV or remove unused assets first.");
  for (const asset of validated.assets) if (!assetBlobs.has(asset.id)) throw new Error(`Original audio “${asset.fileName}” is missing; no backup was produced.`);
  const files: BlobPart[] = [];
  let failure: Error | undefined;
  let finish: ((value: Blob) => void) | undefined;
  let fail: ((error: Error) => void) | undefined;
  const output = new Promise<Blob>((resolve, reject) => { finish = resolve; fail = reject; });
  const zip = new Zip((error, chunk, final) => {
    if (error) { failure = error; fail?.(error); return; }
    if (chunk?.length) files.push(chunk);
    if (final) finish?.(new Blob(files, { type: "application/zip" }));
  });
  const addBytes = (path: string, bytes: Uint8Array) => {
    const entry = new ZipPassThrough(path);
    zip.add(entry);
    entry.push(bytes, true);
  };
  addBytes("manifest.json", strToU8(JSON.stringify({ format: ARCHIVE_FORMAT, schemaVersion: 1, project: validated, assetFiles: Object.fromEntries(validated.assets.map(asset => [asset.id, safeAssetPath(asset.id)])) })));
  let written = 0;
  for (const asset of validated.assets) {
    const blob = assetBlobs.get(asset.id)!;
    const entry = new ZipPassThrough(safeAssetPath(asset.id));
    zip.add(entry);
    if (!blob.size) entry.push(new Uint8Array(), true);
    for (let offset = 0; offset < blob.size; offset += FILE_CHUNK_SIZE) {
      const chunk = new Uint8Array(await blob.slice(offset, Math.min(blob.size, offset + FILE_CHUNK_SIZE)).arrayBuffer());
      const final = offset + chunk.byteLength >= blob.size;
      entry.push(chunk, final);
      written += chunk.byteLength;
      onProgress?.(totalBytes ? written / totalBytes : 1);
    }
  }
  zip.end();
  if (failure) throw failure;
  return output;
}

export async function readAudioProjectArchive(file: File): Promise<AudioProjectBundle> {
  if (file.size > ARCHIVE_FILE_LIMIT) throw new Error("Project archives are limited to 512 MB.");
  let entries: Record<string, Uint8Array>;
  try { entries = unzipSync(new Uint8Array(await file.arrayBuffer())); }
  catch { throw new Error("This file is not a valid Lycium Audio Studio project archive."); }
  const manifestBytes = entries["manifest.json"];
  if (!manifestBytes) throw new Error("Project archive is missing its manifest.");
  let manifest: { format?: unknown; schemaVersion?: unknown; project?: unknown; assetFiles?: Record<string, unknown> };
  try { manifest = JSON.parse(strFromU8(manifestBytes)) as typeof manifest; }
  catch { throw new Error("Project archive manifest is not valid JSON."); }
  if (manifest.format !== ARCHIVE_FORMAT || manifest.schemaVersion !== 1 || !manifest.assetFiles) throw new Error("This project archive version is not supported.");
  const project = parseAudioProject(manifest.project);
  const assets = new Map<string, Blob>();
  for (const asset of project.assets) {
    const path = manifest.assetFiles[asset.id];
    if (typeof path !== "string" || path !== safeAssetPath(asset.id)) throw new Error("Project archive contains an invalid asset reference.");
    const bytes = entries[path];
    if (!bytes || bytes.byteLength !== asset.byteLength) throw new Error(`Audio source “${asset.fileName}” is missing or damaged in this archive.`);
    assets.set(asset.id, new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: asset.mediaType }));
  }
  return { project, assets };
}
