import { API_BASE } from "./appRuntime";

export type ArtifactAuthoringResponse<T> = {
  artifactType: "slideshow" | "assessment";
  document: T;
  sourceReferences: unknown[];
  evidenceCount: number;
  review: { status: "needs_human_review"; documentValidation: { valid: boolean; errors: string[] }; title: string };
  provider: string;
  model: string;
};

export async function generateEducationalArtifact<T>(type: "slideshow" | "assessment", request: string, accessToken: string): Promise<ArtifactAuthoringResponse<T>> {
  const response = await fetch(`${API_BASE}/v1/authoring/${type === "slideshow" ? "presentations" : "assessments"}`, {
    method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ request }),
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(typeof payload.detail === "string" ? payload.detail : `Authoring request failed (${response.status}).`);
  return payload as ArtifactAuthoringResponse<T>;
}
