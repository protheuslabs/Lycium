import { describe, expect, it, vi } from "vitest";
import { makeProject } from "./codePlaygroundHelpers";
import { buildPlaygroundPages } from "./playgroundExport";

vi.mock("esbuild-wasm", async () => {
  const esbuild = await import("esbuild");
  return { ...esbuild, initialize: async () => undefined };
});

describe("Classic portable builds", () => {
  it("includes the implicit JavaScript entry when HTML has no script tag", async () => {
    const project = makeProject("Counter", "counter");
    const [page] = await buildPlaygroundPages(project);
    expect(page.html).toContain("Counter initialized");
    expect(page.html).toContain("<script type=\"module\">");
  });
});
