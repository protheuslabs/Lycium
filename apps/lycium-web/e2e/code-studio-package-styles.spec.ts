import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("package stylesheet imports load in the Classic preview", async ({ page }) => {
  await page.route("https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css", route =>
    route.fulfill({ contentType: "text/css", body: ".package-style-probe { color: rgb(12, 34, 56); }" }));
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write", "execute", "network", "dependencies"]);
  const result = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("configureDependencies", { packages: ["bootstrap@5.3.3"] });
    await api.invoke("write", { path: "script.js", content:
      'import "bootstrap/dist/css/bootstrap.min.css"; document.body.className = "package-style-probe";' });
    return api.invoke("read", { path: "script.js" });
  });
  expect(result, JSON.stringify(result)).toMatchObject({ ok: true });
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("run", {}));
  await expect(page.frameLocator('iframe[title="Code Studio Preview"]').locator("body"))
    .toHaveCSS("color", "rgb(12, 34, 56)", { timeout: 30000 });
});
