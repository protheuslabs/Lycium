import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("build errors link back to the importing source", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "execute"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "index.html", content: '<script type="module" src="./broken.ts"></script>' });
    await api.invoke("write", { path: "broken.ts", content: 'import "./missing-module";' });
    await api.invoke("run", {});
  });
  const output = page.getByRole("region", { name: "Build Output" });
  await expect(output.getByText(/Cannot resolve.*missing-module/)).toBeVisible({ timeout: 60_000 });
  await output.getByRole("button", { name: /broken\.ts:1/ }).click();
  await expect(page.getByLabel("Code editor broken.ts")).toBeVisible();
});
