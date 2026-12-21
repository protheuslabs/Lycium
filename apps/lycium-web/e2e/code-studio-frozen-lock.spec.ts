import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("saved dependency locks are validated without registry access", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read"]);
  const result = await page.evaluate(() => window.lyciumCodeStudio!.invoke("validateDependencyLock", {}));
  expect(result).toMatchObject({ ok: true, value: {} });
});
