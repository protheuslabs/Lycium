import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("compiled package stylesheet imports load in a browser", async ({ page, context }) => {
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
    return api.invoke("build", {});
  });
  expect(result, JSON.stringify(result)).toMatchObject({ ok: true });
  const build = result as { value: { status: string; generatedFiles: { name: string; content: string }[] } };
  expect(build.value.status).toBe("complete");
  const js = build.value.generatedFiles.find(file => file.name === "script.js");
  expect(js).toBeTruthy();
  const document = await context.newPage();
  await document.route("https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css", route =>
    route.fulfill({ contentType: "text/css", body: ".package-style-probe { color: rgb(12, 34, 56); }" }));
  await document.setContent("<body></body>");
  await document.addScriptTag({ content: js!.content });
  await expect(document.locator("body")).toHaveCSS("color", "rgb(12, 34, 56)");
});
