import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("undo preserves subsequent project edits", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  const written = await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "undo-target.js", content: "old" }));
  expect(written).toMatchObject({ ok: true });
  await page.getByRole("button", { name: "File actions for undo-target.js" }).click();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("group", { name: "Actions for undo-target.js" }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: "Undo file change" })).toBeVisible();
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "new-work.js", content: "new" }));
  await page.getByRole("button", { name: "Undo file change" }).click();
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "undo-target.js" })))
    .toMatchObject({ ok: true, value: { content: "old" } });
  expect(await page.evaluate(() => window.lyciumCodeStudio!.invoke("read", { path: "new-work.js" })))
    .toMatchObject({ ok: true, value: { content: "new" } });
});
