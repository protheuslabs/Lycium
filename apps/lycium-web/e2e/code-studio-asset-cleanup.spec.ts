import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("batch asset cleanup can be undone without losing later edits", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["write", "read"]);
  await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("write", { path: "unused-a.png", content: "data:image/png;base64,YQ==" });
    await api.invoke("write", { path: "unused-b.png", content: "data:image/png;base64,Yg==" });
  });
  await page.getByText("Assets and references").click();
  await page.getByRole("checkbox", { name: "Select unused-a.png for cleanup" }).check();
  await page.getByRole("checkbox", { name: "Select unused-b.png for cleanup" }).check();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Delete selected unused assets (2)" }).click();
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "later.js", content: "42" }));
  await page.getByRole("button", { name: "Undo file change" }).click();
  const files = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    return Promise.all(["unused-a.png", "unused-b.png", "later.js"].map(path => api.invoke("read", { path })));
  });
  expect(files.every(file => file.ok)).toBe(true);
});
