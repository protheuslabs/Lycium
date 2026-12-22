import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("same-named sibling suites keep their hooks separate", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const report = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "siblings.test.js", content: `
      let value = 0;
      describe("same", () => {
        beforeEach(() => { value = 1; });
        describe("nested", () => { test("first", () => assert.equal(value, 1)); });
      });
      describe("same", () => {
        beforeEach(() => { value = 2; });
        describe("nested", () => { test("second", () => assert.equal(value, 2)); });
      });
    ` });
    return api.invoke("testReport", { path: "siblings.test.js" });
  });
  expect(report).toMatchObject({ ok: true, value: { passed: 2, failed: 0 } });
});

test("project tests import supported Vitest APIs", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const report = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "imports.test.ts", content: `
      import { describe, test, expect, beforeEach } from "vitest";
      let value = 0;
      describe("counter", () => {
        beforeEach(() => { value = 2; });
        test("increments", () => expect(value + 1).toBe(3));
      });` });
    return api.invoke("testReport", { path: "imports.test.ts" });
  });
  expect(report).toMatchObject({ ok: true, value: { passed: 1, failed: 0 } });
});

test("expect matchers run inside isolated project tests", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const report = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "matchers.test.js", content: `
      test("matchers", () => {
        expect({a: [1, 2]}).toEqual({a: [1, 2]});
        expect(3).not.toBe(4);
        expect("hello").toContain("ell");
        expect(() => { throw Error("oops"); }).toThrow(/oops/);
      });
      test("negated failure", () => expect(1).not.toBe(1));` });
    return api.invoke("testReport", { path: "matchers.test.js" });
  });
  expect(report).toMatchObject({ ok: true, value: { passed: 1, failed: 1 } });
});

test("browser test runner honors focused and skipped suites", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", {
    path: "focus.test.js",
    content: "import { describe, it, afterAll } from 'vitest'; describe.skip('ignored', () => { afterAll(() => { throw Error('skipped teardown ran'); }); it('never', () => { throw Error('ran'); }); }); it('unfocused', () => { throw Error('ran'); }); it.only.each([1, 2])('focused %i', n => expect(n).toBeGreaterThan(0));"
  }));
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Project Tests/ }).click();
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("2 passed · 0 failed · 2 skipped")).toBeVisible({ timeout: 30000 });
  const report = await page.evaluate(() => window.lyciumCodeStudio!.invoke("testReport", { path: "focus.test.js" }));
  expect(report).toMatchObject({ ok: true, value: { passed: 2, failed: 0, skipped: 2 } });
});

test("browser test runner awaits promise matchers", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", {
    path: "async.test.js",
    content: "test('async matchers', async () => { await expect(Promise.resolve(3)).resolves.toBe(3); await expect(Promise.reject(Error('bad'))).rejects.toThrow('bad'); await expect(Promise.resolve(3)).resolves.not.toBe(4); });"
  }));
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Project Tests/ }).click();
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("1 passed · 0 failed")).toBeVisible({ timeout: 30_000 });
});

test("browser test runner supports imported it aliases", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", {
    path: "alias.test.js",
    content: "import { describe, it, expect } from 'vitest'; describe('suite', () => { it.each([1, 2])('value %i', n => expect(n).toBeGreaterThan(0)); });"
  }));
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Project Tests/ }).click();
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("2 passed · 0 failed")).toBeVisible({ timeout: 30_000 });
});

test("browser test runner supports common numeric and collection matchers", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", {
    path: "collection.test.js",
    content: "test('matchers', () => { expect(0.1 + 0.2).toBeCloseTo(0.3); expect([{}]).toContainEqual({}); expect('hello').toMatch(/^hell/); expect(2).toBeLessThan(3); expect([1]).toHaveLength(1); expect(undefined).toBeUndefined(); expect(null).toBeDefined(); });"
  }));
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Project Tests/ }).click();
  await page.getByRole("button", { name: "Run tests" }).click();
  await expect(page.getByText("1 passed · 0 failed")).toBeVisible({ timeout: 30_000 });
});

test("parameterized tests report and rerun individual cases", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", {
    path: "cases.test.js",
    content: "test.each([[1, 2], [2, 5]])('double %i', (n, expected) => assert.equal(n * 2, expected));"
  }));
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Project Tests/ }).click();
  const panel = page.getByRole("region", { name: "Project tests" });
  await panel.getByRole("button", { name: "Run tests" }).click();
  await expect(panel.getByText("1 passed · 1 failed")).toBeVisible({ timeout: 30_000 });
  await panel.getByText(/^FAIL · cases\.test\.js › double 2 ·/).getByRole("button", { name: "Rerun test" }).click();
  await expect(panel.getByText("0 passed · 1 failed")).toBeVisible({ timeout: 30_000 });
});

test("suite teardown failure marks the final test failed", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const report = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "teardown.test.js", content: 'describe("suite", () => { afterAll(() => { throw Error("cleanup failed"); }); test("works", () => assert(true)); });' });
    return api.invoke("testReport", { path: "teardown.test.js" });
  });
  expect(report).toMatchObject({ ok: true, value: { passed: 0, failed: 1, results: [{ name: expect.stringContaining("works"), passed: false, error: expect.stringContaining("cleanup failed") }] } });
});

test("individual reruns do not import unrelated test files", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "a.test.js", content: 'test("first", () => assert(true));' });
    await api.invoke("write", { path: "z.test.js", content: 'test("second", () => assert(true));' });
  });
  const results = await page.evaluate(() => window.lyciumCodeStudio!.invoke("test", { path: "*" }));
  expect(results).toMatchObject({ ok: true, value: [{ passed: true }, { passed: true }] });
  const id = (results as { ok: true; value: { id: string }[] }).value[1]!.id;
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "a.test.js", content: 'throw Error("unrelated module loaded");' }));
  const rerun = await page.evaluate(id => window.lyciumCodeStudio!.invoke("test", { path: "*", id }), id);
  expect(rerun).toMatchObject({ ok: true, value: [{ id, name: expect.stringContaining("second"), passed: true }] });
});

test("Code Studio watches project edits and reruns tests", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "watch.test.js", content: "test('example', () => assert.equal(1, 2));" }));
  await page.getByRole("button", { name: "Add panel", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a workspace panel" }).getByRole("button", { name: /Project Tests/ }).click();
  await page.getByLabel("Watch project changes").check();
  await expect(page.getByText("0 passed · 1 failed")).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "watch.test.js", content: "test('example', () => assert.equal(1, 1));" }));
  await expect(page.getByText("1 passed · 0 failed")).toBeVisible({ timeout: 30_000 });
  await page.getByLabel("Watch project changes").uncheck();
});
