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
});
