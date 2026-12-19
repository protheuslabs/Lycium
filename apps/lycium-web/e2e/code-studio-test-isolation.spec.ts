import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("all-files tests isolate module globals and continue after a failed file", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  const report = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "a.test.js", content: "globalThis.shared = 42; test('first', () => assert.equal(globalThis.shared, 42));" });
    await api.invoke("write", { path: "b.test.js", content: "throw Error('load failure');" });
    await api.invoke("write", { path: "c.test.js", content: "test('fresh', () => assert.equal(globalThis.shared, undefined));" });
    return api.invoke("testReport", { path: "*" });
  });
  expect(report, JSON.stringify(report)).toMatchObject({ ok: true, value: { passed: 2, failed: 1 } });
});
