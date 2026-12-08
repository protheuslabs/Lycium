import { afterEach, describe, expect, it, vi } from "vitest";
import { getLectureNarration } from "./lectureNarrationCache";

describe("lecture narration audio", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("identifies a static-host routing failure instead of reporting a generic generation error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Method Not Allowed", { status: 405 })));
    await expect(getLectureNarration("Test sentence.", "session-token")).rejects.toThrow("GitHub Pages cannot generate narration");
  });

  it("plays a cached studio voice without requiring a new sign-in or provider request", async () => {
    vi.stubGlobal("location", { origin: "https://lycium.test" });
    vi.stubGlobal("caches", { open: vi.fn().mockResolvedValue({ match: vi.fn().mockResolvedValue(new Response(new Blob(["cached-audio"]))) }) });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await getLectureNarration("Cached sentence.", undefined)).size).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("requests audio with the signed-in session and returns the MP3 blob", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(new Blob(["audio"]), {
      status: 200,
      headers: { "Content-Type": "audio/mpeg" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    const audio = await getLectureNarration("Explain electron orbitals.", "session-token");

    expect(audio.size).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/v1/authoring/narration");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer session-token",
      Accept: "audio/mpeg",
    });
    expect(init.body).toBe(JSON.stringify({ text: "Explain electron orbitals.", voice: "marin" }));
  });

  it("surfaces provider errors without returning an invalid audio clip", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Provider unavailable." }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    })));

    await expect(getLectureNarration("Explain electron orbitals.", "session-token")).rejects.toThrow("Provider unavailable.");
  });
});
