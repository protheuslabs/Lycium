export const VECTOR_DOCUMENT_SCHEMA_VERSION = 1 as const;
export const VECTOR_DOCUMENT_LIMIT_BYTES = 20 * 1024 * 1024;

export interface VectorStudioDocument {
  schemaVersion: typeof VECTOR_DOCUMENT_SCHEMA_VERSION;
  kind?: "vector" | "ui";
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  canvas: Record<string, unknown>;
}

export function createVectorDocument(input: Partial<VectorStudioDocument> = {}): VectorStudioDocument {
  const now = new Date().toISOString();
  return {
    schemaVersion: VECTOR_DOCUMENT_SCHEMA_VERSION,
    kind: input.kind ?? "vector",
    id: input.id ?? crypto.randomUUID(),
    title: input.title?.trim() || "Untitled vector design",
    createdAt: input.createdAt ?? now,
    updatedAt: input.updatedAt ?? now,
    canvas: input.canvas ?? { version: "7.4.0", objects: [] },
  };
}

export function parseVectorDocument(input: unknown): VectorStudioDocument {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("This file is not a Vector Studio document.");
  const value = input as Partial<VectorStudioDocument>;
  if (value.schemaVersion === undefined) throw new Error("This file is not a Vector Studio document.");
  if (value.schemaVersion !== VECTOR_DOCUMENT_SCHEMA_VERSION) throw new Error("This Vector Studio document version is not supported.");
  if (typeof value.id !== "string" || !value.id.trim()) throw new Error("The vector document is missing its ID.");
  if (typeof value.title !== "string" || typeof value.createdAt !== "string" || typeof value.updatedAt !== "string") throw new Error("The vector document metadata is incomplete.");
  if (!value.canvas || typeof value.canvas !== "object" || Array.isArray(value.canvas) || !Array.isArray(value.canvas.objects)) throw new Error("The vector document canvas data is invalid.");
  if (value.kind !== undefined && value.kind !== "vector" && value.kind !== "ui") throw new Error("This design workspace type is not supported.");
  // Documents created before UI Designer reused the vector editor have no kind and remain Vector Studio projects.
  const document = { ...value, kind: value.kind ?? "vector" } as VectorStudioDocument;
  if (new TextEncoder().encode(JSON.stringify(document)).byteLength > VECTOR_DOCUMENT_LIMIT_BYTES) throw new Error("Vector Studio documents are limited to 20 MB.");
  return structuredClone(document);
}

export function vectorFileName(title: string, extension: "json" | "svg" | "png"): string {
  const stem = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "vector-design";
  return `${stem}.${extension}`;
}
