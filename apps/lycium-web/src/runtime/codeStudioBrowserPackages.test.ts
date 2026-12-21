import { afterEach, describe, expect, it, vi } from "vitest";
import { auditBrowserLock, clearBrowserPackageCache, fetchBrowserTypeFiles, lockedBrowserSpecifier, resolveBrowserPackages, validateFrozenBrowserLock } from "./codeStudioBrowserPackages";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";

const project: SandboxProject = { id: "p", name: "Test", packages: ["@scope/pkg@^2.0.0"], files: [] };
afterEach(() => vi.unstubAllGlobals());
describe("browser package resolution", () => {
  it("recovers from transient registry failures without caching failures", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ versions: { "2.1.0": {} } }) });
    vi.stubGlobal("fetch", fetcher);
    expect((await resolveBrowserPackages(project))["@scope/pkg"]?.version).toBe("2.1.0");
    expect(fetcher).toHaveBeenCalledTimes(3);
    await resolveBrowserPackages(project);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
  it("does not retry permanent registry errors or cancelled work", async () => {
    const fetcher = vi.fn(async () => ({ ok: false, status: 404 }));
    vi.stubGlobal("fetch", fetcher);
    await expect(resolveBrowserPackages(project)).rejects.toThrow("404");
    expect(fetcher).toHaveBeenCalledTimes(1);
    const controller = new AbortController();
    controller.abort();
    await expect(resolveBrowserPackages(project, controller.signal)).rejects.toThrow();
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("audits exact locked registry metadata and rejects changed integrity", async () => {
    const registry: Record<string, object> = {
      root: { name: "root", version: "1.2.0", dist: { integrity: "sha512-YWJj" }, dependencies: { child: "^2" } },
      child: { name: "child", version: "2.1.0" },
    };
    const fetcher = vi.fn(async (url: string) => ({ ok: true, json: async () => registry[url.split("/").at(-2)!] }));
    vi.stubGlobal("fetch", fetcher);
    const locked: SandboxProject = { ...project, packages: ["root@^1"], browserPackageLock: {
      root: { requested: "^1", version: "1.2.0", integrity: "sha512-YWJj", dependencies: { child: "^2" }, resolvedDependencies: { child: "2.1.0" } }
    } };
    expect(await auditBrowserLock(locked)).toMatchObject({ metadataOnly: true, packages: [
      { name: "root", version: "1.2.0", integrityVerified: true }, { name: "child", version: "2.1.0", integrityVerified: false }
    ] });
    registry.root = { ...registry.root, dist: { integrity: "sha512-ZGVm" } };
    await expect(auditBrowserLock(locked)).rejects.toThrow(/integrity mismatch/);
    registry.root = { ...registry.root, dist: { integrity: "sha512-YWJj" } };
    registry.child = { name: "child", version: "2.1.0", dependencies: { missing: "^1" } };
    await expect(auditBrowserLock(locked)).rejects.toThrow(/locked dependency missing/);
  });
  it("validates frozen versions offline and rejects stale or incomplete pins", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const locked: SandboxProject = { ...project, packages: ["root@^1.0.0"], browserPackageLock: {
      root: { requested: "^1.0.0", version: "1.2.0", dependencies: { child: "^2.0.0" }, resolvedDependencies: { child: "2.1.0" } }
    } };
    expect(validateFrozenBrowserLock(locked)).toEqual(locked.browserPackageLock);
    expect(() => validateFrozenBrowserLock({ ...locked, packages: ["root@^3.0.0"] })).toThrow(/stale/i);
    expect(() => validateFrozenBrowserLock({ ...locked, browserPackageLock: { root: { ...locked.browserPackageLock!.root!, resolvedDependencies: {} } } })).toThrow(/locked dependency/i);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("reuses successful registry metadata and supports explicit cache invalidation", async () => {
    const fetcher = vi.fn(async () => ({ ok: true, json: async () => ({ versions: { "2.1.0": { license: "MIT" } } }) }));
    vi.stubGlobal("fetch", fetcher);
    await resolveBrowserPackages(project);
    await resolveBrowserPackages(project);
    expect(fetcher).toHaveBeenCalledTimes(1);
    clearBrowserPackageCache();
    await resolveBrowserPackages(project);
    expect(fetcher).toHaveBeenCalledTimes(2);
    const controller = new AbortController(); controller.abort();
    await expect(resolveBrowserPackages(project, controller.signal)).rejects.toThrow();
  });
  it("downloads DefinitelyTyped declarations when a package has no bundled types", async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes("registry.npmjs.org")) return { ok: true, json: async () => ({ version: "1.2.3" }) };
      if (url.endsWith("/?meta")) return { ok: true, json: async () => ({ files: url.includes("@types/") ? [{ path: "/index.d.ts", size: 20 }] : [{ path: "/package.json", size: 2 }] }) };
      return { ok: true, text: async () => url.endsWith(".d.ts") ? "export const value: number;" : "{}" };
    });
    vi.stubGlobal("fetch", fetcher);
    const files = await fetchBrowserTypeFiles({ example: { requested: "1.0.0", version: "1.0.0" } });
    expect(files["node_modules/@types/example/index.d.ts"]).toContain("number");
    expect(files["node_modules/example/package.json"]).toBe("{}");
  });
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
    clearBrowserPackageCache();
    await expect(resolveBrowserPackages({ ...project, packages: ["root@1.0.0"] })).rejects.toThrow("Conflicting browser dependency versions");
  });
});
