import { afterEach, describe, expect, it, vi } from "vitest";
import { generateEducationalArtifact } from "./educationalArtifactAuthoring";

describe("independent artifact authoring", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sends the Supabase session token to the protected generation route", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ artifactType: "slideshow" }), { status: 200 }));
    vi.stubGlobal("fetch", fetch);
    await generateEducationalArtifact("slideshow", "Explain electron configuration.", "session-token");
    const request = fetch.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(request.headers).get("authorization")).toBe("Bearer session-token");
  });
});
