import { expect, test } from "@playwright/test";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("test panel shows progress before a suite finishes", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "progress.test.js", content: 'test("first", () => {}); test("slow", async () => { await new Promise(r => setTimeout(r, 3000)); });' }));
  await page.getByRole("button", { name: "Tests", exact: true }).click();
  const panel = page.getByRole("region", { name: "Project tests" });
  await panel.getByLabel("Test file").selectOption("progress.test.js");
  await panel.getByRole("button", { name: "Run tests" }).click();
  await expect(panel.getByRole("status")).toContainText("Running 1 of 2", { timeout: 60_000 });
  await expect(panel.getByRole("status")).toContainText("2 passed", { timeout: 15_000 });
});

test("editor call tips highlight the active argument", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "signature.ts", content: "declare function mix(first: number, second: string): void;\nmix(1, 'x');" }));
  await page.getByRole("button", { name: "signature.ts", exact: true }).click();
  const editor = page.getByLabel("Code editor signature.ts");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("declare function mix(first: number, second: string): void;\nmix(1, ");
  await expect(page.locator(".cm-studio-signature strong")).toHaveText("second: string", { timeout: 15_000 });
});

test("pathological regex search times out without blocking the workspace", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "slow.js", content: "a".repeat(10000) + "!" }));
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const panel = page.getByRole("region", { name: "Project Search" });
  await panel.getByLabel("Regex").check();
  await panel.getByLabel("Search all project files").fill("(a+)+$");
  await expect(panel.getByRole("alert")).toContainText("time limit", { timeout: 10000 });
  await panel.getByLabel("Search all project files").fill("a!");
  await expect(panel.getByText("slow.js:1")).toBeVisible();
});

test("regex search is isolated and supports capture replacement", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "regex.js", content: "item12" }));
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const panel = page.getByRole("region", { name: "Project Search" });
  await panel.getByLabel("Regex").check();
  await panel.getByLabel("Search all project files").fill("item([0-9]+)");
  await expect(panel.getByText("regex.js:1")).toBeVisible();
  await panel.getByLabel("Replace with").fill("value$1");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Replace all" }).click();
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "regex.js" })))
    .toMatchObject({ ok: true, value: expect.objectContaining({ content: "value12" }) });
  await panel.getByLabel("Search all project files").fill("[");
  await expect(panel.getByRole("alert")).toBeVisible();
});

test("project replacement confirms and retains a recovery snapshot", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "search.js", content: "const a = 'needle';" }));
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const panel = page.getByRole("region", { name: "Project Search" });
  await panel.getByLabel("Search all project files").fill("needle");
  await panel.getByLabel("Replace with").fill("$&");
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Replace all" }).click();
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "search.js" })))
    .toMatchObject({ ok: true, value: expect.objectContaining({ content: "const a = '$&';" }) });
  const snapshots = await page.evaluate(() => window.lyciumCodeStudio!.invoke("snapshots", {}));
  expect(snapshots).toMatchObject({ ok: true, value: expect.arrayContaining([expect.objectContaining({ id: expect.any(String) })]) });
});

test("project search can replace one file without changing other matches", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "one.js", content: "needle" });
    await api.invoke("write", { path: "two.js", content: "needle" });
  });
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const panel = page.getByRole("region", { name: "Project Search" });
  await panel.getByLabel("Search all project files").fill("needle");
  await panel.getByLabel("Replace with").fill("changed");
  await panel.getByText("Replace in one file").click();
  page.once("dialog", dialog => dialog.accept());
  await panel.getByRole("button", { name: "Replace in one.js" }).click();
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "one.js" })))
    .toMatchObject({ ok: true, value: expect.objectContaining({ content: "changed" }) });
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "two.js" })))
    .toMatchObject({ ok: true, value: expect.objectContaining({ content: "needle" }) });
});

test("imported CSS updates preserve live preview state", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "theme.css", content: "button { color: rgb(12, 34, 56) }" });
    await api.invoke("write", { path: "script.js", content: 'import "./theme.css"; let n = 0; document.querySelector("#result").innerHTML = \'<button id="counter">0</button>\'; document.querySelector("#counter").onclick = e => e.target.textContent = String(++n);' });
    await api.invoke("write", { path: "index.html", content: '<main id="result"></main><script type="module" src="./script.js"></script>' });
    await api.invoke("run", {});
  });
  const counter = page.frameLocator('iframe[title="Code Studio Preview"]').locator("#counter");
  await expect(counter).toHaveCSS("color", "rgb(12, 34, 56)", { timeout: 60_000 });
  await counter.click();
  await expect(counter).toHaveText("1");
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "theme.css", content: "button { color: rgb(65, 43, 21) }" }));
  await expect(counter).toHaveCSS("color", "rgb(65, 43, 21)", { timeout: 60_000 });
  await expect(counter).toHaveText("1");
});

test("live CSS edits retain nested asset URLs and preview state", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("mkdir", { path: "src/styles" });
    await api.invoke("write", { path: "src/styles/theme.css", content: 'button { background-image: url("../logo.svg"); color: red }' });
    await api.invoke("write", { path: "src/logo.svg", content: "data:image/svg+xml;base64," + btoa('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="blue"/></svg>') });
    await api.invoke("write", { path: "script.js", content: 'import "./src/styles/theme.css"; let n = 0; document.querySelector("#result").innerHTML = \'<button id="counter">0</button>\'; document.querySelector("#counter").onclick = e => e.target.textContent = String(++n);' });
    await api.invoke("write", { path: "index.html", content: '<main id="result"></main><script type="module" src="./script.js"></script>' });
    await api.invoke("run", {});
  });
  const counter = page.frameLocator('iframe[title="Code Studio Preview"]').locator("#counter");
  await expect(counter).toHaveCSS("color", "rgb(255, 0, 0)", { timeout: 60_000 });
  await counter.click();
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "src/styles/theme.css", content: 'button { background-image: url("../logo.svg"); color: blue }' }));
  await expect(counter).toHaveCSS("color", "rgb(0, 0, 255)", { timeout: 60_000 });
  await expect(counter).toHaveText("1");
  await expect(counter).toHaveCSS("background-image", /data:image\/svg\+xml/);
});

test("falsy thrown values and failed suite setup never pass tests", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const result = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "falsy.test.js", content: `
      test("throws zero", () => { throw 0; });
      describe("broken setup", () => {
        beforeAll(() => { throw null; });
        test("first", () => {});
        test("second", () => {});
      });
      describe("broken cleanup", () => {
        afterEach(() => { throw false; });
        test("cleanup", () => {});
      });` });
    return api.invoke("testReport", { path: "falsy.test.js" });
  });
  expect(result).toMatchObject({ ok: true, value: { passed: 0, failed: 4 } });
});

test("empty test files report failure rather than a passing empty run", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const report = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "empty.test.js", content: "// no tests" });
    return api.invoke("testReport", { path: "empty.test.js" });
  });
  expect(report).toMatchObject({ ok: true, value: { passed: 0, failed: 1, results: [{ passed: false, error: expect.stringContaining("No tests were registered") }] } });
});

test("agent discovers project test files without executing them", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const result = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "sample.test.js", content: 'throw new Error("must not run during discovery");' });
    return api.invoke("discoverTests", {});
  });
  expect(result).toMatchObject({ ok: true, value: [{ path: "sample.test.js", fileId: expect.any(String) }] });
});

test("dragging a selected file moves the complete explorer selection", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("mkdir", { path: "destination" });
    await api.invoke("write", { path: "first.txt", content: "first" });
    await api.invoke("write", { path: "second.txt", content: "second" });
  });
  await page.getByRole("button", { name: "Select paths" }).click();
  await page.getByLabel("Select file first.txt").check();
  await page.getByLabel("Select file second.txt").check();
  const data = await page.evaluateHandle(() => new DataTransfer());
  await page.getByRole("button", { name: "first.txt", exact: true }).dispatchEvent("dragstart", { dataTransfer: data });
  await page.locator(".cp-folder-button").filter({ hasText: "destination" }).dispatchEvent("drop", { dataTransfer: data });
  for (const name of ["first.txt", "second.txt"]) {
    await expect.poll(() => page.evaluate(path => window.lyciumCodeStudio!.invoke("read", { path }), "destination/" + name)).toMatchObject({ ok: true });
  }
});

test("binary imports resolve to usable data URLs in the compiled preview", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.locator('input[type="file"][multiple]:not([webkitdirectory])').setInputFiles({ name: "model.glb", mimeType: "application/octet-stream", buffer: Buffer.from([0, 255, 128, 1]) });
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "model.glb" }))).toMatchObject({ ok: true });
  await page.evaluate(() => window.lyciumCodeStudio!.proposeChanges([
    { path: "index.html", content: '<div id="result"></div><script type="module" src="./main.ts"></script>' },
    { path: "main.ts", content: 'import model from "./model.glb"; fetch(model).then(r => r.arrayBuffer()).then(b => { document.getElementById("result")!.textContent = Array.from(new Uint8Array(b)).join(","); });' },
  ]));
  const review = page.locator(".cp-change-review-panel");
  for (let i = 0; i < 2; i++) await review.getByRole("button", { name: "Accept file" }).first().click();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.frameLocator(".cp-iframe").locator("#result")).toHaveText("0,255,128,1", { timeout: 60_000 });
});

test("nested ZIP imports preserve source and assets in the workspace", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  const archive = zipSync({ "src/nested/example.ts": strToU8("export const answer = 42;"), "public/example.svg": strToU8('<svg xmlns="http://www.w3.org/2000/svg"/>') });
  await page.locator('input[type="file"][accept=".zip,application/zip"]').setInputFiles({ name: "nested.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  await grantCodeStudioPermissions(page, ["read"]);
  await expect.poll(async () => page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "src/nested/example.ts" }))).toMatchObject({ ok: true, value: { content: "export const answer = 42;" } });
  const asset = await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "public/example.svg" }));
  expect(asset).toMatchObject({ ok: true, value: { content: '<svg xmlns="http://www.w3.org/2000/svg"/>' } });
});

test("nested project asset URLs render in the actual preview", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  const archive = zipSync({ "pages/index.html": strToU8('<img alt="Nested logo" src="../assets/logo.png">'), "assets/logo.png": png });
  await page.locator('input[type="file"][accept=".zip,application/zip"]').setInputFiles({ name: "assets.zip", mimeType: "application/zip", buffer: Buffer.from(archive) });
  const image = page.frameLocator('iframe[title="Code Studio Preview"]').getByAltText("Nested logo");
  await expect(image).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
});

test("opt-in module updates preserve preview state", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const setup = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    const project = api.getProject();
    const html = project?.files.find(file => file.lang === "html");
    const js = project?.files.find(file => file.lang === "js" && /\.[cm]?[jt]sx?$/.test(file.name));
    if (!html || !js) throw new Error("Missing starter files");
    await api.invoke("write", { path: html.name, content: '<button id="count">0</button>' });
    await api.invoke("write", { path: js.name, content: `let count = 0; const button = document.querySelector('#count'); button.onclick = () => button.textContent = String(++count); export function onStudioUpdate(next) { return next.onStudioUpdate(); }` });
    return js.name;
  });
  const preview = page.frameLocator('iframe[title="Code Studio Preview"]');
  const count = preview.getByRole("button", { name: "0" });
  await count.click({ timeout: 60_000 });
  const update = `export function onStudioUpdate() { document.querySelector('#count').dataset.updated = 'yes'; }`;
  expect(await page.evaluate(({ content, path }) => window.lyciumCodeStudio!.invoke("write", { path, content }), { content: update, path: setup })).toMatchObject({ ok: true });
  await expect(preview.getByRole("button", { name: "1" })).toHaveAttribute("data-updated", "yes", { timeout: 60_000 });
});

test("multiple entry builds can preview an alternate entry without changing the project", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const original = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "alternate.js", content: 'document.body.innerHTML = "Alternate entry running";' });
    return api.getProject()?.entryFile ?? null;
  });
  await page.locator('summary[aria-label="Build output settings and actions"]').click();
  await page.getByRole("button", { name: "Show build diagnostics" }).click();
  await page.getByText("Multiple entry builds", { exact: true }).click({ timeout: 15_000 });
  await page.getByLabel("alternate.js", { exact: true }).check();
  await page.getByRole("button", { name: "Build selected entries" }).click();
  await page.getByRole("button", { name: "Preview alternate.js" }).click({ timeout: 60_000 });
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByText("Alternate entry running")).toBeVisible();
  expect(await page.evaluate(() => window.lyciumCodeStudio!.getProject()?.entryFile ?? null)).toBe(original);
});

test("agent exports an authorized portable source archive", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read"]);
  const denied = await page.evaluate(() => window.lyciumCodeStudio!.invoke("exportSource", {}));
  expect(denied).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
  await grantCodeStudioPermissions(page, ["read", "write", "export"]);
  const written = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("mkdir", { path: "nested" });
    return api.invoke("write", { path: "nested/example.js", content: "export const answer = 42;" });
  });
  expect(written.ok).toBe(true);
  const reply = await page.evaluate(() => window.lyciumCodeStudio!.invoke("exportSource", {}));
  expect(reply.ok).toBe(true);
  if (!reply.ok) throw new Error(reply.error.message);
  const archive = reply.value as { data: string; mediaType: string };
  expect(archive.mediaType).toBe("application/zip");
  const entries = unzipSync(Uint8Array.from(atob(archive.data), char => char.charCodeAt(0)));
  expect(strFromU8(entries["nested/example.js"]!)).toBe("export const answer = 42;");
});

test("agent observes project changes with a scoped revision cursor", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const result = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    const initial = await api.invoke("watch", { revision: 0 });
    const write = await api.invoke("write", { path: "watched.js", content: "secret" });
    const changes = await api.invoke("watch", { revision: 0 });
    return { initial, write, changes };
  });
  expect(result.initial).toMatchObject({ ok: true, value: { revision: 0, reset: false } });
  expect(result.write.ok).toBe(true);
  expect(result.changes).toMatchObject({ ok: true, value: { revision: 1, events: [{ changes: [{ path: "watched.js", kind: "added" }] }] } });
});

test("root explorer rename repairs references", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const setup = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "rename-target.js", content: "export const n = 1;" });
    return api.invoke("write", { path: "consumer.js", content: 'import { n } from "./rename-target.js";' });
  });
  expect(setup.ok).toBe(true);
  page.once("dialog", dialog => dialog.accept("renamed.js"));
  await page.locator(".cp-file-btn").filter({ hasText: "rename-target.js" }).dblclick();
  const consumer = await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "consumer.js" }));
  expect(consumer).toMatchObject({ ok: true, value: { content: expect.stringContaining("./renamed.js") } });
});

test("imported image previews only on request", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.locator('input[type="file"][multiple]:not([webkitdirectory])').setInputFiles({
    name: "sample.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>'),
  });
  await page.getByText("Assets and references", { exact: true }).click();
  await expect(page.getByAltText("Preview of sample.svg")).toHaveCount(0);
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(page.getByAltText("Preview of sample.svg")).toBeVisible();
  await page.getByRole("button", { name: "Hide preview" }).click();
  await expect(page.getByAltText("Preview of sample.svg")).toHaveCount(0);
});

test("authorized agent runs a Python project and unittest", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "execute", "network"]);
  const result = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "main.py", content: "print(6 * 7)" });
    await api.invoke("write", { path: "test_math.py", content: "import unittest\nclass MathTest(unittest.TestCase):\n def test_sum(self): self.assertEqual(2+2, 4)" });
    const run = await api.invoke("pythonRun", { path: "main.py" });
    const test = await api.invoke("pythonTest", { path: "test_math.py" });
    return { run, test };
  });
  expect(result.run).toMatchObject({ ok: true, value: { stdout: "42\n", error: null } });
  expect(result.test).toMatchObject({ ok: true, value: { tests: [{ passed: true }] } });
});
