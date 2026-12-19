import { afterEach, describe, expect, it, vi } from "vitest";
import { CODE_STUDIO_AGENT_MANIFEST, CodeStudioAgent, type AgentEnvironment } from "./codeStudioAgent";
import type { SandboxProject } from "../components/Utilities/codePlaygroundHelpers";
function setup() {
  let project: SandboxProject = { id: "p", name: "Test", packages: [], files: [{ id: "f", name: "index.html", lang: "html", content: "hello" }] };
  const run = vi.fn();
  const environment: AgentEnvironment = { project: () => project, update: next => { project = next; }, run, stop: vi.fn(),
    executions: () => [], snapshot: async () => ({}), snapshots: async () => [], restore: async () => ({}) };
  return { agent: new CodeStudioAgent(), environment, run, project: () => project };
}
describe("Code Studio agent permissions", () => {
  it("scopes language queries to readable project source and validates offsets and kinds", async () => {
    const { agent, environment } = setup();
    environment.update({ ...environment.project(), files: [{ id: "ts", name: "src/main.ts", lang: "js", content: "const x = 1;" }] });
    const language = vi.fn(async () => ({ hover: "const x: 1" }));
    environment.language = language;
    const query = { path: "src/main.ts", offset: 6, kind: "hover" };
    expect(await agent.invoke("languageQuery", query, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "read", true);
    expect(await agent.invoke("languageQuery", query, environment)).toEqual({ ok: true, value: { hover: "const x: 1" } });
    for (const invalid of [{ ...query, offset: -1 }, { ...query, offset: 999 }, { ...query, path: "../main.ts" }, { ...query, kind: "rename" }]) {
      expect(await agent.invoke("languageQuery", invalid, environment)).toMatchObject({ ok: false });
    }
    expect(language).toHaveBeenCalledTimes(1);
  });
  it("separates branch inspection from Git mutations and validates branch and path inputs", async () => {
    const { agent, environment } = setup();
    const git = vi.fn(async () => ({ ref: "feature" }));
    environment.git = git;
    agent.setPermission("p", "read", true);
    expect(await agent.invoke("gitBranches", {}, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitBranch", { ref: "feature" }, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "write", true);
    expect(await agent.invoke("gitBranch", { ref: "../unsafe" }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("gitUnstage", { paths: [".git/config"] }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("gitBranch", { ref: "feature" }, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitUnstage", { paths: ["src/main.ts"] }, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitCheckout", { ref: "feature" }, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitPlanMerge", { ref: "../bad" }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("gitPlanMerge", { ref: "feature" }, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitMerge", { ref: "feature", name: "Test", email: "test@example.org" }, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "delete", true);
    const resolution = { ref: "feature", name: "Test", email: "test@example.org", oursOid: "abc", theirsOid: "def", resolutions: JSON.stringify([{ path: "src/main.ts", content: "resolved" }]) };
    expect(await agent.invoke("gitResolveMerge", { ...resolution, resolutions: '[{"path":".git/config","content":"bad"}]' }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("gitResolveMerge", resolution, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitMerge", { ref: "feature", name: "Test", email: "invalid" }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("gitMerge", { ref: "feature", name: "Test", email: "test@example.org" }, environment)).toMatchObject({ ok: true });
    expect(git).toHaveBeenCalledTimes(7);
  });
  it("advertises and enforces bounded string-array contracts", async () => {
    const { agent, environment, project } = setup();
    agent.setPermission("p", "write", true);
    agent.setPermission("p", "dependencies", true);
    expect(CODE_STUDIO_AGENT_MANIFEST.buildEntries.inputSchema).toMatchObject({
      properties: { entries: { type: "array", minItems: 1, maxItems: 12, items: { type: "string" } } }
    });
    expect(await agent.invoke("configureDependencies", { packages: Array(51).fill("pkg") }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("configureDependencies", { packages: [""] }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("configureDependencies", { packages: [] }, environment)).toMatchObject({ ok: true });
    expect(project().packages).toEqual([]);
  });
  afterEach(() => vi.unstubAllGlobals());
  it("requires execution and network grants for Python and returns structured results", async () => {
    const { agent, environment } = setup();
    environment.python = vi.fn(async () => ({ stdout: "42\n", stderr: "", error: null, artifacts: [] }));
    agent.setPermission("p", "execute", true);
    expect(await agent.invoke("pythonRun", { path: "main.py" }, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "network", true);
    expect(await agent.invoke("pythonTest", { path: "test_main.py" }, environment)).toMatchObject({ ok: true, value: { stdout: "42\n" } });
    expect(environment.python).toHaveBeenCalledWith("test_main.py", true, expect.any(AbortSignal));
  });
  it("withholds asynchronous results after permission revocation or project switching", async () => {
    const { agent, environment } = setup();
    let complete!: (value: unknown) => void;
    environment.test = () => new Promise(resolve => { complete = resolve; });
    agent.setPermission("p", "execute", true);
    const pending = agent.invoke("test", { path: "index.html" }, environment);
    agent.setPermission("p", "execute", false);
    complete([{ name: "private", passed: true }]);
    expect(await pending).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "execute", true);
    const switched = agent.invoke("test", { path: "index.html" }, environment);
    const original = environment.project();
    environment.project = () => ({ ...original, id: "other" });
    complete([]);
    expect(await switched).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
  });
  it("requires explicit export permission and returns a portable source archive", async () => {
    const { agent, environment } = setup();
    agent.setPermission("p", "read", true);
    expect(await agent.invoke("exportSource", {}, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "export", true);
    expect(await agent.invoke("exportSource", {}, environment)).toMatchObject({ ok: true, value: { encoding: "base64", mediaType: "application/zip", data: expect.any(String) } });
    expect(await agent.invoke("exportBuild", {}, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
  });
  it("cancels report execution and exposes a distinct cancellation error", async () => {
    const { agent, environment } = setup();
    environment.test = async (_path, _id, signal) => new Promise((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new Error("Stopped")), { once: true });
    });
    for (const permission of ["execute", "read"] as const) agent.setPermission("p", permission, true);
    const pending = agent.invoke("testReport", { path: "index.html" }, environment);
    const list = await agent.invoke("operations", {}, environment);
    if (!list.ok || !Array.isArray(list.value)) throw new Error("Missing operations");
    await agent.invoke("cancelOperation", { id: list.value[0].id }, environment);
    expect(await pending).toMatchObject({ ok: false, error: { code: "OPERATION_CANCELLED" } });
  });
  it("exposes and cancels a running test without cancelling another project", async () => {
    const { agent, environment } = setup();
    environment.test = async (_path, _id, signal) => new Promise((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new Error("Tests cancelled.")), { once: true });
    });
    for (const permission of ["execute", "read"] as const) agent.setPermission("p", permission, true);
    const running = agent.invoke("test", { path: "index.html" }, environment);
    const list = await agent.invoke("operations", {}, environment);
    if (!list.ok || !Array.isArray(list.value)) throw new Error("Missing operations");
    const id = list.value[0].id as string;
    expect(await agent.invoke("cancelOperation", { id }, environment)).toMatchObject({ ok: true });
    expect(await running).toMatchObject({ ok: false });
    expect(await agent.invoke("operations", {}, environment)).toMatchObject({ ok: true, value: [{ id, state: "cancelled" }] });
  });
  it("requires separate read and write grants for local Git operations", async () => {
    const { agent, environment } = setup();
    const git = vi.fn(async () => ({ oid: "abc" }));
    environment.git = git;
    agent.setPermission("p", "read", true);
    expect(await agent.invoke("gitStatus", {}, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitCommit", { message: "m", name: "A", email: "a@b" }, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "write", true);
    expect(await agent.invoke("gitStage", { paths: ["../secret", 3] }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("gitCommit", { message: "m", name: "A", email: "a@b" }, environment)).toMatchObject({ ok: true, value: { oid: "abc" } });
    expect(git).toHaveBeenCalledTimes(2);
  });
  it("scopes Git history and diff to read permission and validates paths", async () => {
    const { agent, environment } = setup();
    environment.git = vi.fn(async () => []);
    expect(await agent.invoke("gitHistory", {}, environment)).toMatchObject({ error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "read", true);
    expect(await agent.invoke("gitHistory", {}, environment)).toMatchObject({ ok: true });
    expect(await agent.invoke("gitDiff", { path: "../secret" }, environment)).toMatchObject({ ok: false });
    expect(await agent.invoke("gitDiff", { path: "src/main.ts" }, environment)).toMatchObject({ ok: true });
    expect(environment.git).toHaveBeenCalledTimes(2);
  });
  it("resolves dependencies only with explicit network and write grants", async () => {
    const { agent, environment, project } = setup();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ versions: { "1.2.3": { license: "MIT" } } }) })));
    agent.setPermission("p", "write", true);
    agent.setPermission("p", "dependencies", true);
    await agent.invoke("configureDependencies", { packages: ["example@^1.0.0"] }, environment);
    expect(await agent.invoke("resolveDependencies", {}, environment)).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
    expect(fetch).not.toHaveBeenCalled();
    agent.setPermission("p", "network", true);
    expect(await agent.invoke("resolveDependencies", {}, environment)).toMatchObject({ ok: true, value: { example: { requested: "^1.0.0", version: "1.2.3", license: "MIT" } } });
    expect(project().browserPackageLock?.example?.version).toBe("1.2.3");
  });
  it("requires dependency and write grants and reports changes against a saved baseline", async () => {
    const { agent, environment, project } = setup();
    const baseline = structuredClone(project());
    environment.baseline = () => baseline;
    agent.setPermission("p", "write", true);
    expect(await agent.invoke("configureDependencies", { packages: ["react@19.1.0"] }, environment)).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("p", "dependencies", true);
    expect(await agent.invoke("configureDependencies", { packages: ["react@19.1.0"] }, environment)).toMatchObject({ ok: true });
    expect(project().packages).toEqual(["react@19.1.0"]);
    expect(await agent.invoke("configureDependencies", { packages: ["file:../../secret"] }, environment)).toMatchObject({ ok: false });
    agent.setPermission("p", "read", true);
    await agent.invoke("write", { path: "index.html", content: "changed" }, environment);
    expect(await agent.invoke("changes", {}, environment)).toMatchObject({ ok: true, value: [{ path: "index.html", kind: "modified" }] });
  });
  it("denies by default and scopes grants to a project", async () => {
    const { agent, environment } = setup();
    expect(await agent.invoke("workspace", {}, environment)).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
    agent.setPermission("other", "read", true);
    expect((await agent.invoke("workspace", {}, environment)).ok).toBe(false);
    agent.setPermission("p", "read", true);
    expect(await agent.invoke("workspace", {}, environment)).toMatchObject({ ok: true, value: { id: "p" } });
    expect(agent.history()[0].outcome).toBe("allowed");
  });
  it("validates writes and requires separate execution and network grants", async () => {
    const { agent, environment, run, project } = setup();
    agent.setPermission("p", "write", true);
    expect((await agent.invoke("write", { path: "../secret", content: "bad" }, environment)).ok).toBe(false);
    expect((await agent.invoke("write", { path: "index.html", content: "updated" }, environment)).ok).toBe(true);
    expect(project().files[0].content).toBe("updated");
    agent.setPermission("p", "execute", true);
    expect((await agent.invoke("run", {}, environment)).ok).toBe(false);
    agent.setPermission("p", "network", true);
    expect((await agent.invoke("run", {}, environment)).ok).toBe(true);
    expect(run).toHaveBeenCalledOnce();
    expect((await agent.invoke("delete", { path: "index.html" }, environment)).ok).toBe(false);
    expect(await agent.invoke("unknown", {}, environment)).toMatchObject({ error: { code: "UNKNOWN_OPERATION" } });
  });
});
