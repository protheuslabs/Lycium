import { expect, it, vi } from "vitest";
import { boundedGitHttp, publicGitUrl } from "./codeStudioGitTransport";

it("rejects credentials, private hosts and non-HTTPS repositories", () => {
  for (const url of ["http://example.org/a.git", "https://user:secret@example.org/a.git", "https://127.0.0.1/a.git", "https://example.org/a.git?token=x"]) {
    expect(() => publicGitUrl(url)).toThrow();
  }
  expect(publicGitUrl("https://example.org/org/repo.git")).toBe("https://example.org/org/repo.git");
});

it("limits transport to the selected repository and omits credentials", async () => {
  const fetchMock = vi.fn(async () => new Response("git data"));
  vi.stubGlobal("fetch", fetchMock);
  try {
    const http = boundedGitHttp("https://example.org/org/repo.git");
    await expect(http.request({ url: "https://other.org/org/repo.git/info/refs" })).rejects.toThrow(/outside/);
    const response = await http.request({ url: "https://example.org/org/repo.git/info/refs" });
    const chunks = []; for await (const chunk of response.body!) chunks.push(chunk);
    expect(new TextDecoder().decode(chunks[0])).toBe("git data");
    expect(fetchMock).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ credentials: "omit", redirect: "error" }));
  } finally { vi.unstubAllGlobals(); }
});
