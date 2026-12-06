export type EducationalArtifactType = "slideshow" | "assessment";
export type ArtifactVisibility = "public" | "private";
export type EducationalArtifact = {
  id: string;
  artifact_type: EducationalArtifactType;
  title: string;
  description: string;
  visibility: ArtifactVisibility;
  /** Public discoverability is separate from access by a known course artifact reference. */
  discoverable: boolean;
  source_references: unknown[];
  metadata: Record<string, unknown>;
  published_revision: number | null;
  created_at: string;
  updated_at: string;
};
export type EducationalArtifactVersion = {
  artifact: EducationalArtifact;
  revision: number;
  document: unknown;
  source_references: unknown[];
  metadata: Record<string, unknown>;
  published_at: string;
  isDraft: boolean;
};

type StaticArtifactVersion = {
  id: string;
  artifact_type: EducationalArtifactType;
  title: string;
  description?: string;
  visibility: "public";
  revision: number;
  document: unknown;
  source_references?: unknown[];
  metadata?: Record<string, unknown>;
  discoverable?: boolean;
  published_at?: string;
};

/** Loads a published, exact-revision artifact from Supabase, with a repository-bundled
 * static export fallback for GitHub Pages and offline development builds. */
export async function getPublishedEducationalArtifact(id: string, revision?: number): Promise<EducationalArtifactVersion | null> {
  if (!id || (revision !== undefined && (!Number.isInteger(revision) || revision < 1))) return null;
  if (hostedSupabaseEducationalArtifactRepository) {
    try {
      const hosted = await hostedSupabaseEducationalArtifactRepository.get(id, revision);
      if (hosted && !hosted.isDraft) return hosted;
    } catch { /* Static published artifacts remain available when hosted retrieval is unavailable. */ }
  }
  if (typeof window === "undefined") return null;
  try {
    const { browserPathForRoute } = await import("../utils/courseRouting");
    const staticRevision = revision ?? 1;
    const path = browserPathForRoute(`/educational-artifacts/${encodeURIComponent(id)}/${staticRevision}.json`);
    const response = await fetch(path, { headers: { Accept: "application/json" } });
    if (!response.ok) return null;
    const value = await response.json() as StaticArtifactVersion;
    if (value.id !== id || value.revision !== staticRevision || !["slideshow", "assessment"].includes(value.artifact_type) || !value.document) return null;
    const publishedAt = value.published_at ?? new Date(0).toISOString();
    const artifact: EducationalArtifact = {
      id, artifact_type: value.artifact_type, title: value.title,
      description: value.description ?? "", visibility: "public",
      discoverable: value.discoverable === true,
      source_references: value.source_references ?? [], metadata: value.metadata ?? {},
      published_revision: staticRevision, created_at: publishedAt, updated_at: publishedAt,
    };
    return { artifact, revision: staticRevision, document: value.document, source_references: artifact.source_references, metadata: artifact.metadata, published_at: publishedAt, isDraft: false };
  } catch { return null; }
}

export type SupabaseEducationalArtifactRepository = {
  listPublic(type?: EducationalArtifactType): Promise<EducationalArtifact[]>;
  listOwned(userId: string, accessToken: string): Promise<EducationalArtifact[]>;
  get(id: string, revision?: number, accessToken?: string): Promise<EducationalArtifactVersion | null>;
  saveDraft(input: { id: string; type: EducationalArtifactType; title: string; description: string; document: unknown; sourceReferences?: unknown[]; metadata?: Record<string, unknown>; discoverable?: boolean }, accessToken: string): Promise<number>;
  publish(id: string, visibility: ArtifactVisibility, accessToken: string): Promise<number>;
};

export function createSupabaseEducationalArtifactRepository({ url, publishableKey, fetcher = fetch }: { url: string; publishableKey: string; fetcher?: typeof fetch }): SupabaseEducationalArtifactRepository {
  const root = url.replace(/\/$/, "");
  if (!/^https:\/\//.test(root) || !publishableKey.trim()) throw new Error("Educational artifact storage requires a Supabase URL and publishable key.");
  const request = async <T,>(resource: string, init: RequestInit = {}, accessToken?: string): Promise<T> => {
    const response = await fetcher(`${root}/rest/v1/${resource}`, {
      ...init,
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${accessToken ?? publishableKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
        ...init.headers,
      },
    });
    if (!response.ok) throw new Error(`Educational artifact request failed (${response.status}).`);
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  };
  const artifactSelect = "id,artifact_type,title,description,visibility,discoverable,source_references,metadata,published_revision,created_at,updated_at";
  return {
    async listPublic(type) {
      const filter = type ? `&artifact_type=eq.${type}` : "";
      return request<EducationalArtifact[]>(`lycium_educational_artifacts?select=${artifactSelect}&visibility=eq.public&discoverable=eq.true&published_revision=not.is.null${filter}&order=updated_at.desc`);
    },
    async listOwned(userId, accessToken) {
      if (!accessToken || !userId) throw new Error("Listing artifact drafts requires an authenticated account.");
      return request<EducationalArtifact[]>("rpc/list_my_lycium_educational_artifacts_v2", { method: "POST", body: "{}" }, accessToken);
    },
    async get(id, revision, accessToken) {
      const rows = await request<EducationalArtifact[]>(`lycium_educational_artifacts?select=${artifactSelect}&id=eq.${encodeURIComponent(id)}&limit=1`, {}, accessToken);
      const artifact = rows[0];
      if (!artifact) return null;
      if (revision === undefined && accessToken) {
        const drafts = await request<Array<{ document: unknown; draft_revision: number; updated_at: string }>>(
          `lycium_educational_artifact_drafts?select=document,draft_revision,updated_at&artifact_id=eq.${encodeURIComponent(id)}&limit=1`, {}, accessToken,
        );
        if (drafts[0]) return { artifact, revision: drafts[0].draft_revision, document: drafts[0].document, source_references: artifact.source_references, metadata: artifact.metadata, published_at: drafts[0].updated_at, isDraft: true };
      }
      const targetRevision = revision ?? artifact.published_revision;
      if (!targetRevision) return null;
      const versions = await request<Array<{ revision: number; document: unknown; source_references: unknown[]; metadata: Record<string, unknown>; published_at: string }>>(
        `lycium_educational_artifact_versions?select=revision,document,source_references,metadata,published_at&artifact_id=eq.${encodeURIComponent(id)}&revision=eq.${targetRevision}&limit=1`, {}, accessToken,
      );
      const saved = versions[0];
      return saved ? { artifact, ...saved, isDraft: false } : null;
    },
    async saveDraft(input, accessToken) {
      if (!accessToken) throw new Error("Saving an artifact draft requires an authenticated account.");
      const result = await request<unknown>("rpc/save_lycium_educational_artifact_draft", {
        method: "POST",
        body: JSON.stringify({
          p_id: input.id,
          p_artifact_type: input.type,
          p_title: input.title,
          p_description: input.description,
          p_document: input.document,
          p_source_references: input.sourceReferences ?? [],
          p_metadata: input.metadata ?? {},
          p_discoverable: input.discoverable ?? false,
        }),
      }, accessToken);
      return Number(Array.isArray(result) ? result[0] : result);
    },
    async publish(id, visibility, accessToken) {
      if (!accessToken) throw new Error("Publishing an artifact requires an authenticated account.");
      const value = await request<unknown>("rpc/publish_lycium_educational_artifact", { method: "POST", body: JSON.stringify({ p_id: id, p_visibility: visibility }) }, accessToken);
      return Number(value);
    },
  };
}

export const hostedSupabaseEducationalArtifactRepository =
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ? createSupabaseEducationalArtifactRepository({ url: process.env.NEXT_PUBLIC_SUPABASE_URL, publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY })
    : null;
