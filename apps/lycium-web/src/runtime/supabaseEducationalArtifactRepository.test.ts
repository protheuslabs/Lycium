import { describe, expect, it, vi } from "vitest";
import { createSupabaseEducationalArtifactRepository, getPublishedEducationalArtifact } from "./supabaseEducationalArtifactRepository";

describe("Supabase educational artifact repository", () => {
  it("uses the owner-only listing RPC and bearer session, without exposing owner identifiers", async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json([]));
    const repository = createSupabaseEducationalArtifactRepository({ url: "https://example.supabase.co", publishableKey: "publishable", fetcher });
    await repository.listOwned("user-1", "session-token");
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("/rpc/list_my_lycium_educational_artifacts");
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get("authorization")).toBe("Bearer session-token");
  });

  it("lists only public artifacts explicitly marked discoverable", async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request) => Response.json([]));
    const repository = createSupabaseEducationalArtifactRepository({ url: "https://example.supabase.co", publishableKey: "publishable", fetcher });
    await repository.listPublic("slideshow");
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("visibility=eq.public");
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("discoverable=eq.true");
    expect(String(fetcher.mock.calls[0]?.[0])).toContain("artifact_type=eq.slideshow");
  });

  it("persists draft documents through the authenticated RPC and returns its draft revision", async () => {
    const fetcher = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => Response.json(3));
    const repository = createSupabaseEducationalArtifactRepository({ url: "https://example.supabase.co", publishableKey: "publishable", fetcher });
    const revision = await repository.saveDraft({ id: "assessment-a", type: "assessment", title: "Atomic structure", description: "Practice", document: { format: "lycium-assessment" } }, "session-token");
    expect(revision).toBe(3);
    expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toMatchObject({ p_id: "assessment-a", p_artifact_type: "assessment", p_discoverable: false });
  });

  it("retrieves the selected immutable revision for public readers", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json([{ id: "presentation-a", artifact_type: "slideshow", title: "Lecture", description: "", visibility: "public", discoverable: false, source_references: [], metadata: {}, published_revision: 2, created_at: "", updated_at: "" }]))
      .mockResolvedValueOnce(Response.json([{ revision: 1, document: { version: 1, id: "presentation-a" }, source_references: [], metadata: {}, published_at: "2026-12-01" }]));
    const repository = createSupabaseEducationalArtifactRepository({ url: "https://example.supabase.co", publishableKey: "publishable", fetcher });
    const result = await repository.get("presentation-a", 1);
    expect(result).toMatchObject({ revision: 1, document: { id: "presentation-a" }, isDraft: false });
    expect(String(fetcher.mock.calls[0]?.[0])).not.toContain("discoverable=");
    expect(String(fetcher.mock.calls[1]?.[0])).toContain("revision=eq.1");
  });

  it("loads an exact published revision from the static export fallback under the GitHub Pages base path", async () => {
    vi.stubGlobal("window", { location: { pathname: "/Lycium/courses/example" } });
    const document = { id: "assessment-static", format: "lycium-assessment" };
    const fetcher = vi.fn(async () => Response.json({ id: "assessment-static", artifact_type: "assessment", title: "Static", revision: 2, document }));
    vi.stubGlobal("fetch", fetcher);
    try {
      const result = await getPublishedEducationalArtifact("assessment-static", 2);
      expect(fetcher).toHaveBeenCalledWith("/Lycium/educational-artifacts/assessment-static/2.json", expect.any(Object));
      expect(result).toMatchObject({ artifact: { visibility: "public", discoverable: false, published_revision: 2 }, revision: 2, document, isDraft: false });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
