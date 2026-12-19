import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("agent corrects a data-driven project, verifies output and snapshots it", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "delete", "execute", "network", "dependencies"]);
  const initial = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    const workspace = await api.invoke("workspace", {});
    const html = await api.invoke("write", { path: "index.html", content: '<main id="result"></main><script type="module" src="./script.js"></script>' });
    const data = await api.invoke("write", { path: "data.json", content: '[{"amount":2},{"amount":5}]' });
    const source = await api.invoke("write", { path: "script.js", content: 'throw new Error("deliberate failure");' });
    const run = await api.invoke("run", {});
    return [workspace, html, data, source, run];
  });
  expect(initial.every(reply => reply.ok)).toBe(true);
  const refactor = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("mkdir", { path: "data" });
    await api.invoke("write", { path: "values.js", content: "export const value = 1;" });
    await api.invoke("write", { path: "consumer.js", content: 'import { value } from "./values";' });
    const moved = await api.invoke("move", { path: "values.js", destination: "data/values.js" });
    return [moved, await api.invoke("read", { path: "consumer.js" })];
  });
  expect(refactor[0]).toMatchObject({ ok: true, value: { path: "data/values.js" } });
  expect(refactor[1]).toMatchObject({ ok: true, value: { content: expect.stringContaining("./data/values") } });
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.getConsole().some(entry => entry.text.includes("deliberate failure"))), { timeout: 60_000 }).toBe(true);
  const correction = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    const diagnostic = await api.invoke("executions", {});
    const write = await api.invoke("write", { path: "script.js", content: 'import rows from "./data.json"; const total = rows.reduce((sum, row) => sum + row.amount, 0); if (total !== 7) throw Error("test failed"); document.querySelector("#result").textContent = "Total: " + total; console.log("test passed");' });
    const run = await api.invoke("run", {});
    return [diagnostic, write, run];
  });
  expect(correction.every(reply => reply.ok)).toBe(true);
  await expect(page.frameLocator(".cp-iframe").getByText("Total: 7")).toBeVisible({ timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.getConsole().some(entry => entry.text.includes("test passed")))).toBe(true);
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("snapshot", {}))).toMatchObject({ ok: true });
  const tests = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "sum.test.ts", content: 'import rows from "./data.json"; test("total", () => assert.equal(rows.reduce((sum, row) => sum + row.amount, 0), 7)); test("failure", () => assert.equal(1, 2));' });
    return api.invoke("test", { path: "sum.test.ts" });
  });
  expect(tests).toMatchObject({ ok: true, value: [{ name: "total", passed: true }, { name: "failure", passed: false }] });
  const report = await page.evaluate(() => window.lyciumCodeStudio!.invoke("testReport", { path: "sum.test.ts" }));
  expect(report).toMatchObject({ ok: true, value: { schemaVersion: 1, passed: 1, failed: 1, results: [{ name: "total" }, { name: "failure" }] } });
  const rerun = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    const all = await api.invoke("test", { path: "sum.test.ts" });
    const results = (all as { value: { id: string }[] }).value;
    return api.invoke("test", { path: "sum.test.ts", id: results[1].id });
  });
  expect(rerun).toMatchObject({ ok: true, value: [{ name: "failure", passed: false }] });
  expect((rerun as { value: unknown[] }).value).toHaveLength(1);
  const hooks = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "hooks.test.js", content: `
      let count = 0;
      describe("suite", () => {
        beforeAll(() => { count = 1; });
        beforeEach(() => { count++; });
        afterEach(() => { count++; });
        afterAll(() => { assert.equal(count, 5); });
        test("first", async () => {
          assert.equal(count, 2);
          assert.deepEqual({ items: [1, 2] }, { items: [1, 2] });
          assert.throws(() => { throw Error("invalid input"); }, "invalid");
          await assert.rejects(async () => { throw Error("offline"); }, "offline");
        });
        test("second", () => assert.equal(count, 4));
      });` });
    return api.invoke("test", { path: "hooks.test.js" });
  });
  expect(hooks).toMatchObject({ ok: true, value: [{ name: "suite › first", passed: true }, { name: "suite › second", passed: true }] });
  expect((hooks as { value: unknown[] }).value).toHaveLength(2);
  const build = await page.evaluate(async () => window.lyciumCodeStudio!.invoke("build", {}));
  expect(build).toMatchObject({ ok: true, value: { status: "complete", dependencyGraph: { inputs: expect.any(Array), outputs: expect.any(Array) } } });
  const graph = (build as { value: { dependencyGraph: { inputs: { path: string }[]; outputs: { bytes: number }[] } } }).value.dependencyGraph;
  expect(graph.inputs.some(input => input.path.includes("script.js"))).toBe(true);
  expect(graph.outputs.some(output => output.bytes > 0)).toBe(true);
  const modules = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("mkdir", { path: "src" });
    await api.invoke("write", { path: "src/Card.module.css", content: ".title { color: rgb(12, 34, 56); }" });
    await api.invoke("write", { path: "script.js", content: 'import styles from "./src/Card.module.css"; const el = document.querySelector("#result"); el.className = styles.title; el.textContent = "Scoped card";' });
    return api.invoke("run", {});
  });
  expect(modules).toMatchObject({ ok: true });
  const card = page.frameLocator(".cp-iframe").getByText("Scoped card");
  await expect(card).toHaveCSS("color", "rgb(12, 34, 56)", { timeout: 60_000 });
  const vue = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("configureDependencies", { packages: ["vue@3.5.22"] });
    await api.invoke("write", { path: "src/Card.vue", content: '<template><p :class="$style.title">Vue module card</p></template><style module lang="scss">$ink: rgb(23, 45, 67); .title { color: $ink; }</style>' });
    await api.invoke("write", { path: "script.js", content: 'import { createApp } from "vue"; import Card from "./src/Card.vue"; createApp(Card).mount("#result");' });
    return api.invoke("run", {});
  });
  expect(vue).toMatchObject({ ok: true });
  await expect(page.frameLocator(".cp-iframe").getByText("Vue module card")).toHaveCSS("color", "rgb(23, 45, 67)", { timeout: 60_000 });
  const sass = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "src/_tokens.scss", content: "$accent: rgb(34, 56, 78);" });
    await api.invoke("write", { path: "src/theme.scss", content: '@use "tokens"; #result { color: tokens.$accent; }' });
    await api.invoke("write", { path: "script.js", content: 'import "./src/theme.scss"; document.querySelector("#result").textContent = "Sass preview";' });
    return api.invoke("run", {});
  });
  expect(sass).toMatchObject({ ok: true });
  await expect(page.frameLocator(".cp-iframe").getByText("Sass preview")).toHaveCSS("color", "rgb(34, 56, 78)", { timeout: 60_000 });
  await page.route("https://registry.npmjs.org/react", route => route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { versions: { "19.2.0": { license: "MIT" } } } }));
  await page.route("https://registry.npmjs.org/react-dom", route => route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { versions: { "19.2.0": { license: "MIT", dependencies: { scheduler: "^0.27.0" }, peerDependencies: { react: "^19.2.0" } } } } }));
  await page.route("https://registry.npmjs.org/scheduler", route => route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: { versions: { "0.27.0": { license: "MIT" } } } }));
  const pinned = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("configureDependencies", { packages: ["react@19.2.0", "react-dom@19.2.0"] });
    const lock = await api.invoke("resolveDependencies", {});
    await api.invoke("write", { path: "script.js", content: 'import React from "react"; import { createRoot } from "react-dom/client"; createRoot(document.querySelector("#result")).render(React.createElement("button", { onClick: e => e.target.textContent = "Pinned clicked" }, "Pinned React"));' });
    await api.invoke("run", {});
    return lock;
  });
  expect(pinned, JSON.stringify(pinned)).toMatchObject({ ok: true, value: { "react-dom": { version: "19.2.0", peerDependencies: { react: "^19.2.0" }, resolvedDependencies: { scheduler: "0.27.0" } } } });
  const button = page.frameLocator(".cp-iframe").getByRole("button", { name: "Pinned React" });
  await button.click({ timeout: 60_000 });
  await expect(page.frameLocator(".cp-iframe").getByRole("button", { name: "Pinned clicked" })).toBeVisible();
});

test("a runaway test can be cancelled without blocking the workspace", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "execute"]);
  await page.evaluate(async () => {
    await window.lyciumCodeStudio!.invoke("write", { path: "loop.test.js", content: "test('loop', () => { while (true) {} });" });
    const running = window.lyciumCodeStudio!.invoke("test", { path: "loop.test.js" });
    await new Promise(resolve => setTimeout(resolve, 3000));
    await window.lyciumCodeStudio!.invoke("stop", {});
    await running;
  });
  await expect(page.getByRole("button", { name: "Simple", exact: true })).toBeVisible();
});

test("a timed-out suite retains completed results and leaves the workspace usable", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "execute"]);
  const result = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "timeout.test.js", content: "test('finished', () => assert.equal(1, 1)); test('stuck', () => { while (true) {} });" });
    return api.invoke("test", { path: "timeout.test.js" });
  });
  expect(result).toMatchObject({ ok: true, value: [
    { name: "finished", passed: true }, { name: "Test run timeout", passed: false },
  ] });
  await expect(page.getByRole("button", { name: "Simple", exact: true })).toBeVisible();
});

test("test dependency errors explain the isolated worker limitation", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "execute", "dependencies"]);
  const reply = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("configureDependencies", { packages: ["example-package@1.0.0"] });
    await api.invoke("write", { path: "external.test.js", content: 'import { value } from "example-package"; test("value", () => assert.equal(value, 1));' });
    return api.invoke("test", { path: "external.test.js" });
  });
  expect(reply).toMatchObject({ ok: false, error: { message: expect.stringContaining("External browser packages") } });
  await expect(page.getByRole("button", { name: "Simple", exact: true })).toBeVisible();
});
