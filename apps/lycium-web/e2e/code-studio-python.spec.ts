import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("Code Studio runs a Python project and applies its generated artifact", async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await page.getByRole("button", { name: "Templates", exact: true }).click();
  await page.getByRole("button", { name: /Interactive Counter/ }).click();
  const denied = await page.evaluate(async () => window.lyciumCodeStudio?.invoke("workspace", {}));
  expect(denied).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
  await grantCodeStudioPermissions(page, ["write"]);
  const writes = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    return [
      await api.invoke("write", { path: "main.py", content: "from statistics import mean\nfrom pathlib import Path\nvalues = [1, 2, 6]\nprint(mean(values))\nPath('result.txt').write_text(str(mean(values)))" }),
    ];
  });
  expect(writes[0]).toMatchObject({ ok: true });
  await page.getByRole("button", { name: "Python", exact: true }).click();
  const panel = page.getByRole("region", { name: "Python project runtime" });
  await panel.getByRole("button", { name: "Run Python" }).click({ timeout: 60_000 });
  await expect(panel.locator("pre")).toContainText("3", { timeout: 180_000 });
  await expect(panel.getByText("result.txt", { exact: true })).toBeVisible();
  await panel.getByRole("button", { name: "Apply generated files" }).click();
  await expect(page.getByRole("button", { name: "result.txt", exact: true })).toBeVisible();
});
