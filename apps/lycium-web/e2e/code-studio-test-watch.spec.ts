import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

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
