export const ARTIFACT_HANDOFF_SCHEMA_VERSION = 1 as const;
export const MAX_HANDOFF_ARTIFACT_BYTES = 2 * 1024 * 1024;
const INLINE_PAYLOAD_LIMIT = 64 * 1024;
const DATABASE_NAME = "lycium-cross-tool-artifacts";
const ENVELOPE_STORE = "envelopes";
const BLOB_STORE = "blobs";

export type ArtifactProvenance = { applicationId: string; operation: string; createdAt: string };
export type ArtifactSourceRef = { applicationId: string; artifactId: string; revision?: string };
export type ArtifactEnvelope<T> = {
  schemaVersion: typeof ARTIFACT_HANDOFF_SCHEMA_VERSION;
  id: string;
  type: string;
  title: string;
  description: string;
  createdAt: string;
  provenance: ArtifactProvenance;
  sourceRef: ArtifactSourceRef;
  payloadBytes: number;
  payload?: T;
  payloadBlobId?: string;
};
export type ArtifactHeader = Omit<ArtifactEnvelope<never>, "payload" | "payloadBlobId">;

export const ARTIFACT_CAPABILITIES = {
  "code-studio-demo": { producedBy: ["code-playground"], consumedBy: ["slideshow"], payloadSchema: "CodeStudioLectureDemoV1", maxBytes: MAX_HANDOFF_ARTIFACT_BYTES },
} as const;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("Cross-tool artifacts require browser IndexedDB."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, ARTIFACT_HANDOFF_SCHEMA_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(ENVELOPE_STORE)) request.result.createObjectStore(ENVELOPE_STORE, { keyPath: "id" });
      if (!request.result.objectStoreNames.contains(BLOB_STORE)) request.result.createObjectStore(BLOB_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open the artifact database."));
  });
}

function validType(type: string) { return Object.hasOwn(ARTIFACT_CAPABILITIES, type); }

export async function publishArtifact<T>(input: { type: keyof typeof ARTIFACT_CAPABILITIES; title: string; description?: string; payload: T; provenance: Omit<ArtifactProvenance, "createdAt">; sourceRef: ArtifactSourceRef }): Promise<ArtifactEnvelope<T>> {
  const { type } = input;
  if (!validType(type)) throw new Error("This artifact type is not registered for cross-tool handoff.");
  if (!input.title.trim() || input.title.length > 200 || (input.description?.length ?? 0) > 2000) throw new Error("Artifact title or description exceeds its supported length.");
  if (!input.provenance.applicationId || !input.provenance.operation || !input.sourceRef.applicationId || !input.sourceRef.artifactId) throw new Error("Artifact provenance and source reference are required.");
  const encodedPayload = JSON.stringify(input.payload);
  if (typeof encodedPayload !== "string") throw new Error("Artifact payload must be JSON serializable.");
  const payloadBytes = new TextEncoder().encode(encodedPayload).byteLength;
  if (payloadBytes > ARTIFACT_CAPABILITIES[type].maxBytes) throw new Error("Artifact exceeds the 2 MiB handoff limit.");
  const id = crypto.randomUUID(), createdAt = new Date().toISOString();
  const payloadBlobId = payloadBytes > INLINE_PAYLOAD_LIMIT ? `${id}:payload` : undefined;
  const envelope: ArtifactEnvelope<T> = {
    schemaVersion: ARTIFACT_HANDOFF_SCHEMA_VERSION,
    id,
    type,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    createdAt,
    provenance: { ...input.provenance, createdAt },
    sourceRef: structuredClone(input.sourceRef),
    payloadBytes,
    ...(payloadBlobId ? { payloadBlobId } : { payload: input.payload }),
  };
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(payloadBlobId ? [ENVELOPE_STORE, BLOB_STORE] : [ENVELOPE_STORE], "readwrite");
    transaction.objectStore(ENVELOPE_STORE).put(envelope);
    if (payloadBlobId) transaction.objectStore(BLOB_STORE).put({ id: payloadBlobId, value: encodedPayload });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error("Could not save this artifact."));
    transaction.onabort = () => reject(transaction.error ?? new Error("Artifact save was cancelled."));
  }).finally(() => database.close());
  return envelope;
}

export async function getArtifact<T>(id: string, expectedType?: string): Promise<ArtifactEnvelope<T> | null> {
  const database = await openDatabase();
  const stored = await new Promise<ArtifactEnvelope<T> | undefined>((resolve, reject) => {
    const request = database.transaction(ENVELOPE_STORE, "readonly").objectStore(ENVELOPE_STORE).get(id);
    request.onsuccess = () => resolve(request.result as ArtifactEnvelope<T> | undefined);
    request.onerror = () => reject(request.error ?? new Error("Could not read this artifact."));
  });
  if (!stored) { database.close(); return null; }
  if (stored.schemaVersion !== ARTIFACT_HANDOFF_SCHEMA_VERSION || !validType(stored.type) || (expectedType && stored.type !== expectedType)) { database.close(); throw new Error("Artifact schema or type is unsupported."); }
  const payloadBlobId = stored.payloadBlobId;
  if (!payloadBlobId) { database.close(); return stored; }
  const blob = await new Promise<{ id: string; value: string } | undefined>((resolve, reject) => {
    const request = database.transaction(BLOB_STORE, "readonly").objectStore(BLOB_STORE).get(payloadBlobId);
    request.onsuccess = () => resolve(request.result as { id: string; value: string } | undefined);
    request.onerror = () => reject(request.error ?? new Error("Could not read the artifact payload."));
  }).finally(() => database.close());
  if (!blob) throw new Error("Artifact payload is missing from local storage.");
  const payload = JSON.parse(blob.value) as T;
  return { ...stored, payload };
}

export async function listArtifacts(type?: string): Promise<ArtifactHeader[]> {
  const database = await openDatabase();
  const stored = await new Promise<ArtifactEnvelope<unknown>[]>((resolve, reject) => {
    const request = database.transaction(ENVELOPE_STORE, "readonly").objectStore(ENVELOPE_STORE).getAll();
    request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result as ArtifactEnvelope<unknown>[] : []);
    request.onerror = () => reject(request.error ?? new Error("Could not list saved artifacts."));
  }).finally(() => database.close());
  return stored.filter((item) => item.schemaVersion === ARTIFACT_HANDOFF_SCHEMA_VERSION && validType(item.type) && (!type || item.type === type))
    .map(({ payload: _payload, payloadBlobId: _payloadBlobId, ...header }) => header)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}
