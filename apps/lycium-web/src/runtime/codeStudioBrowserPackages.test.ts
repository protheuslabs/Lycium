import { afterEach, describe, expect, it, vi } from "vitest";
import { lockedBrowserSpecifier, resolveBrowserPackages } from "./codeStudioBrowserPackages";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Test", packages: ["@scope/pkg@^2.0.0"], files: [] };
afterEach(() => vi.unstubAllGlobals());
describe("browser package resolution", () => {
  it("locks the highest matching direct version and records licensing", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ versions: { "1.9.0": {}, "2.1.0": { license: "MIT" }, "3.0.0": {} } }) })));
    const lock = await resolveBrowserPackages(project);
    expect(lock["@scope/pkg"]).toEqual({ requested: "^2.0.0", version: "2.1.0", license: "MIT" });
    expect(lockedBrowserSpecifier("@scope/pkg", "^2.0.0", lock)).toBe("@scope/pkg@2.1.0");
    expect(lockedBrowserSpecifier("@scope/pkg", "^3.0.0", lock)).toBe("@scope/pkg@^3.0.0");
  });
  it("rejects failed lookups and unsupported ranges", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 503 })));
    await expect(resolveBrowserPackages(project)).rejects.toThrow("503");
    await expect(resolveBrowserPackages({ ...project, packages: ["pkg@file:../pkg"] })).rejects.toThrow();
  });
  it("locks nested dependencies once and rejects conflicting ranges", async () => {
    const registry: Record<string, object> = {
      root: { versions: { "1.0.0": { dependencies: { child: "^2.0.0" } } } },
      child: { versions: { "2.1.0": { dependencies: { leaf: "^3.0.0" } } } },
      leaf: { versions: { "3.2.0": {} } },
    };
    const fetcher = vi.fn(async (url: string) => ({ ok: true, json: async () => registry[url.split("/").at(-1)!] }));
    vi.stubGlobal("fetch", fetcher);
    const result = await resolveBrowserPackages({ ...project, packages: ["root@1.0.0"] });
    expect(result.root?.resolvedDependencies).toEqual({ child: "2.1.0", leaf: "3.2.0" });
    expect(fetcher).toHaveBeenCalledTimes(3);
    registry.root = { versions: { "1.0.0": { dependencies: { child: "^2.0.0", leaf: "^1.0.0" } } } };
    registry.leaf = { versions: { "1.0.0": {}, "3.2.0": {} } };
    await expect(resolveBrowserPackages({ ...project, packages: ["root@1.0.0"] })).rejects.toThrow("Conflicting browser dependency versions");
  });
});
