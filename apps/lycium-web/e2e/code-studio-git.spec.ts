import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";

test("agent inspects committed Git history and editor differences", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const result = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "tracked.txt", content: "before" });
    const stage = await api.invoke("gitStage", { paths: ["tracked.txt"] });
    if (!stage.ok) throw new Error(stage.error.message);
    const commit = await api.invoke("gitCommit", { message: "Initial file", name: "Example", email: "example@example.org" });
    if (!commit.ok) throw new Error(commit.error.message);
    await api.invoke("write", { path: "tracked.txt", content: "after" });
    return { history: await api.invoke("gitHistory", {}), diff: await api.invoke("gitDiff", { path: "tracked.txt" }) };
  });
  expect(result.history).toMatchObject({ ok: true, value: [{ message: "Initial file\n", author: "Example" }] });
  expect(result.diff).toMatchObject({ ok: true, value: { path: "tracked.txt", before: "before", after: "after" } });
});

test("Git checkout preserves unknown binary assets", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.locator('input[type="file"][multiple]:not([webkitdirectory])').setInputFiles({ name: "model.glb", mimeType: "model/gltf-binary", buffer: Buffer.from([0, 255, 128, 1]) });
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  await panel.getByLabel("Commit message").fill("Binary asset");
  await panel.getByLabel("Author", { exact: true }).fill("Example");
  await panel.getByLabel("Email").fill("example@example.org");
  await panel.getByRole("button", { name: "Commit staged files" }).click();
  await expect(panel.getByRole("status")).toContainText("Committed");
  await panel.getByLabel("New branch").fill("asset-branch");
  await panel.getByRole("button", { name: "Create branch" }).click();
  await panel.getByLabel("Checkout branch").selectOption("asset-branch");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Checkout branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Checked out asset-branch");
  const result = await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "model.glb" }));
  expect(result).toMatchObject({ ok: true, value: { content: "data:application/octet-stream;base64,AP+AAQ==" } });
});

test("local Git archive transfers history without repository credentials", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const open = async (target: typeof page) => {
    await target.goto(target === page ? "/Lycium/utilities/code-playground" : new URL("/Lycium/utilities/code-playground", page.url()).href);
    await target.getByRole("button", { name: "Advanced", exact: true }).click();
    await target.getByRole("button", { name: "Git", exact: true }).click();
    return target.getByRole("region", { name: "Local Git" });
  };
  const panel = await open(page);
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  await panel.getByLabel("Commit message").fill("Archive initial");
  await panel.getByLabel("Author", { exact: true }).fill("Example");
  await panel.getByLabel("Email").fill("example@example.org");
  await panel.getByRole("button", { name: "Commit staged files" }).click();
  await expect(panel.getByRole("status")).toContainText("Committed");
  const downloadPromise = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export local Git archive" }).click();
  const download = await downloadPromise;
  const archive = await readFile((await download.path())!);
  const entries = Object.keys(unzipSync(archive));
  expect(entries).toContain(".git/HEAD");
  expect(entries).not.toContain(".git/config");
  const context = await browser.newContext();
  try {
    const other = await context.newPage();
    other.on("dialog", dialog => dialog.accept());
    const imported = await open(other);
    await imported.getByLabel("Import local Git archive").setInputFiles({ name: "repo.zip", mimeType: "application/zip", buffer: archive });
    await expect(imported.getByRole("status")).toContainText("Repository imported");
    await imported.getByRole("button", { name: "Show history" }).click();
    await expect(imported.getByRole("status")).toContainText("Archive initial");
  } finally { await context.close(); }
});

test("local Git commits, branches and fast-forward merges restore editor files", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  const stage = async () => {
    await expect(panel.getByRole("checkbox").first()).toBeVisible();
    for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
    await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  };
  const commit = async (message: string) => {
    await panel.getByLabel("Commit message").fill(message);
    await panel.getByLabel("Author", { exact: true }).fill("Example");
    await panel.getByLabel("Email").fill("example@example.org");
    await panel.getByRole("button", { name: "Commit staged files" }).click();
    await expect(panel.getByRole("status")).toContainText("Committed");
  };
  await stage();
  await commit("Initial");
  await panel.getByLabel("New branch").fill("feature");
  await panel.getByRole("button", { name: "Create branch" }).click();
  await panel.getByLabel("Checkout branch").selectOption("feature");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Checkout branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Checked out feature");
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "feature.js", content: "export const feature = true;" }))).toMatchObject({ ok: true });
  await panel.getByRole("button", { name: "Refresh working tree" }).click();
  // Wait for refresh to actually expose the new file, not a stale existing row.
  await expect(panel.getByRole("checkbox", { name: "feature.js · changed" })).toBeVisible();
  await stage();
  await expect(panel.getByRole("checkbox", { name: "feature.js · staged" })).toBeVisible();
  await commit("Feature");
  await expect(panel.getByRole("checkbox", { name: "feature.js · clean" })).toBeVisible();
  await panel.getByLabel("Checkout branch").selectOption("main");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Checkout branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Checked out main");
  await panel.getByLabel("Checkout branch").selectOption("feature");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Fast-forward selected branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Fast-forward merge completed");
});

test("local Git merges divergent branches without losing either change", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  const commit = async (message: string) => {
    await expect(panel.getByRole("checkbox").first()).toBeVisible();
    for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
    await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
    await panel.getByLabel("Commit message").fill(message);
    await panel.getByLabel("Author", { exact: true }).fill("Example");
    await panel.getByLabel("Email").fill("example@example.org");
    await panel.getByRole("button", { name: "Commit staged files" }).click();
    await expect(panel.getByRole("status")).toContainText("Committed");
  };
  const checkout = async (branch: string) => {
    await panel.getByLabel("Checkout branch").selectOption(branch);
    page.once("dialog", dialog => dialog.accept());
    await panel.getByRole("button", { name: "Checkout branch" }).click();
    await expect(panel.getByRole("status")).toContainText("Checked out " + branch);
  };
  const add = async (path: string) => {
    expect(await page.evaluate(path => window.lyciumCodeStudio!.invoke("write", { path, content: "export const value = 1;" }), path)).toMatchObject({ ok: true });
    await panel.getByRole("button", { name: "Refresh working tree" }).click();
    await expect(panel.getByRole("checkbox", { name: new RegExp(path.replaceAll(".", "\\.")) })).toBeVisible();
  };
  await commit("Initial");
  await panel.getByLabel("New branch").fill("feature");
  await panel.getByRole("button", { name: "Create branch" }).click();
  await checkout("feature");
  await add("feature.js"); await commit("Feature");
  await checkout("main");
  await add("main-only.js"); await commit("Main change");
  await panel.getByLabel("Checkout branch").selectOption("feature");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Merge selected branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Branch merge completed");
  await page.getByRole("button", { name: "Files", exact: true }).click();
  await expect(page.getByRole("button", { name: "feature.js", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "main-only.js", exact: true })).toBeVisible();
});

test("conflicting Git merge preserves the current branch and editor", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  const commit = async (message: string) => {
    await expect(panel.getByRole("checkbox").first()).toBeVisible();
    for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
    await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
    await panel.getByLabel("Commit message").fill(message);
    await panel.getByLabel("Author", { exact: true }).fill("Example");
    await panel.getByLabel("Email").fill("example@example.org");
    await panel.getByRole("button", { name: "Commit staged files" }).click();
    await expect(panel.getByRole("status")).toContainText("Committed");
  };
  const checkout = async (branch: string) => {
    await panel.getByLabel("Checkout branch").selectOption(branch);
    page.once("dialog", dialog => dialog.accept());
    await panel.getByRole("button", { name: "Checkout branch" }).click();
    await expect(panel.getByRole("status")).toContainText("Checked out " + branch);
  };
  const write = async (content: string) => {
    await page.evaluate(() => window.lyciumCodeStudio!.invoke("mkdir", { path: "src" }));
    expect(await page.evaluate(content => window.lyciumCodeStudio!.invoke("write", { path: "src/conflict.js", content }), content)).toMatchObject({ ok: true });
    await panel.getByRole("button", { name: "Refresh working tree" }).click();
  };
  await write("export const value = 0;"); await commit("Base");
  await panel.getByLabel("New branch").fill("feature");
  await panel.getByRole("button", { name: "Create branch" }).click();
  await checkout("feature");
  await write("export const value = 1;"); await commit("Feature");
  await checkout("main");
  await write("export const value = 2;"); await commit("Main");
  await panel.getByLabel("Checkout branch").selectOption("feature");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Merge selected branch" }).click();
  await expect(panel.getByRole("status")).toBeVisible();
  await expect(panel.getByRole("status")).not.toContainText("merge completed");
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "src/conflict.js" }))).toMatchObject({ ok: true, value: expect.objectContaining({ content: "export const value = 2;" }) });
  await checkout("feature");
  await checkout("main");
  await panel.getByRole("button", { name: "Show history" }).click();
  await expect(panel.getByRole("status")).toContainText("Main");
  await expect(panel.getByRole("status")).not.toContainText("Feature");
  await panel.getByLabel("Checkout branch").selectOption("feature");
  await panel.getByRole("button", { name: "Preview merge conflicts" }).click();
  const resolver = panel.getByRole("region", { name: "Resolve merge conflicts" });
  await expect(resolver).toBeVisible();
  await grantCodeStudioPermissions(page, ["delete"]);
  const plan = await page.evaluate(() => window.lyciumCodeStudio!.invoke("gitPlanMerge", { ref: "feature" }));
  if (!plan.ok) throw new Error(plan.error.message);
  const oids = plan.value as { oursOid: string; theirsOid: string };
  const stale = await page.evaluate(oids => window.lyciumCodeStudio!.invoke("gitResolveMerge", {
    ref: "feature", name: "Example", email: "example@example.org", theirsOid: oids.theirsOid, oursOid: "stale",
    resolutions: JSON.stringify([{ path: "src/conflict.js", content: "export const value = 3;" }]),
  }), oids);
  expect(stale).toMatchObject({ ok: false });
  await resolver.getByText("Incoming changes against ancestor").click();
  await resolver.getByRole("button", { name: "Edit both versions" }).click();
  await expect(resolver.getByLabel("Resolved content")).toHaveValue(/<<<<<<< current/);
  await page.once("dialog", dialog => dialog.accept());
  await resolver.getByRole("button", { name: "Commit resolved merge" }).click();
  await expect(panel.getByRole("status")).toContainText("Remove conflict markers");
  await resolver.getByRole("button", { name: "Use incoming" }).click();
  const resolved = await page.evaluate(oids => window.lyciumCodeStudio!.invoke("gitResolveMerge", {
    ref: "feature", name: "Example", email: "example@example.org", oursOid: oids.oursOid, theirsOid: oids.theirsOid,
    resolutions: JSON.stringify([{ path: "src/conflict.js", content: "export const value = 1;" }]),
  }), oids);
  expect(resolved, JSON.stringify(resolved)).toMatchObject({ ok: true, value: { resolved: true } });
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "src/conflict.js" }))).toMatchObject({ ok: true, value: expect.objectContaining({ content: "export const value = 1;" }) });
});

test("agent stages and commits through permission-scoped local Git", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  const status = await page.evaluate(() => window.lyciumCodeStudio!.invoke("gitStatus", {}));
  expect(status).toMatchObject({ ok: true, value: { branch: "main", rows: expect.any(Array) } });
  if (!status.ok || !status.value || !Array.isArray((status.value as { rows: unknown }).rows)) throw new Error("Missing Git status.");
  const paths = (status.value as { rows: [string, number, number, number][] }).rows.map(row => row[0]);
  expect(await page.evaluate(paths => window.lyciumCodeStudio!.invoke("gitStage", { paths }), paths)).toMatchObject({ ok: true });
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("gitCommit", { message: "Agent commit", name: "Example", email: "example@example.org" }))).toMatchObject({ ok: true, value: { oid: expect.any(String) } });
});

test("agent merges a local branch with explicit permissions", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "delete"]);
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  const status = await page.evaluate(() => window.lyciumCodeStudio!.invoke("gitStatus", {}));
  if (!status.ok) throw new Error(status.error.message);
  const paths = (status.value as { rows: [string, number, number, number][] }).rows.map(row => row[0]);
  const invoke = (operation: string, input: Record<string, unknown>) =>
    page.evaluate(({ operation, input }) => window.lyciumCodeStudio!.invoke(operation, input), { operation, input });
  expect(await invoke("gitStage", { paths })).toMatchObject({ ok: true });
  const author = { name: "Example", email: "example@example.org" };
  expect(await invoke("gitCommit", { ...author, message: "Base" })).toMatchObject({ ok: true });
  expect(await invoke("gitBranch", { ref: "feature" })).toMatchObject({ ok: true });
  expect(await invoke("gitCheckout", { ref: "feature" })).toMatchObject({ ok: true });
  expect(await invoke("write", { path: "feature.js", content: "export const feature = 1;" })).toMatchObject({ ok: true });
  expect(await invoke("gitStage", { paths: ["feature.js"] })).toMatchObject({ ok: true });
  expect(await invoke("gitCommit", { ...author, message: "Feature" })).toMatchObject({ ok: true });
  expect(await invoke("gitCheckout", { ref: "main" })).toMatchObject({ ok: true });
  expect(await invoke("gitMerge", { ...author, ref: "feature" })).toMatchObject({ ok: true, value: { alreadyMerged: false } });
  expect(await invoke("read", { path: "feature.js" })).toMatchObject({ ok: true, value: { content: "export const feature = 1;" } });
});

test("checkout preserves uncommitted editor changes", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "read"]);
  await page.getByRole("button", { name: "Git", exact: true }).click();
  const panel = page.getByRole("region", { name: "Local Git" });
  await panel.getByRole("button", { name: "Initialize local repository" }).click();
  await expect(panel.getByRole("checkbox").first()).toBeVisible();
  for (const checkbox of await panel.getByRole("checkbox").all()) await checkbox.check();
  await panel.getByRole("button", { name: "Stage selected", exact: true }).click();
  await panel.getByLabel("Commit message").fill("Initial");
  await panel.getByLabel("Author", { exact: true }).fill("Example");
  await panel.getByLabel("Email").fill("example@example.org");
  await panel.getByRole("button", { name: "Commit staged files" }).click();
  await expect(panel.getByRole("status")).toContainText("Committed");
  await panel.getByLabel("New branch").fill("feature");
  await panel.getByRole("button", { name: "Create branch" }).click();
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "unsaved.js", content: "export const saved = false;" }));
  await panel.getByLabel("Checkout branch").selectOption("feature");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Checkout branch" }).click();
  await expect(panel.getByRole("status")).toContainText("Commit or remove working changes");
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "unsaved.js" })))
    .toMatchObject({ ok: true, value: { content: "export const saved = false;" } });
});
