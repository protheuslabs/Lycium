import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("simple panels can select additional source files without changing the project", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(async () => {
    await window.lyciumCodeStudio!.invoke("write", { path: "first.js", content: "export const first = 1;" });
    await window.lyciumCodeStudio!.invoke("write", { path: "extra.js", content: "export const extra = 42;" });
  });
  await page.getByRole("button", { name: "Simple", exact: true }).click();
  const mobileTabs = page.getByRole("group", { name: "Editor tabs" });
  if (await mobileTabs.isVisible()) {
    await mobileTabs.getByRole("button", { name: "JavaScript", exact: true }).click();
    await expect(mobileTabs.getByRole("button", { name: "JavaScript", exact: true })).toHaveAttribute("aria-pressed", "true");
  }
  const picker = page.getByLabel("Select js file");
  await expect(picker).toBeVisible();
  await picker.selectOption({ label: "extra.js" });
  await expect(page.getByLabel("Code editor extra.js")).toBeVisible();
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "extra.js" })))
    .toMatchObject({ ok: true, value: { content: "export const extra = 42;" } });
});
