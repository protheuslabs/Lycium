import { expect, test } from "@playwright/test";

test("inline rich text keeps the caret stable through React updates", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the desktop editing workflow once.");
  await page.goto("/Lycium/tools/slideshow");
  await page.getByRole("button", { name: /Blank presentation/ }).click();
  const menus = page.getByRole("navigation", { name: "Presentation menus" });
  await menus.getByText("Insert", { exact: true }).click();
  await page.getByRole("button", { name: "Insert text" }).click();
  const object = page.locator(".slideshow-slide [data-object-id]").last();
  await object.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Edit text or equation" }).click();
  const editor = page.locator('[contenteditable="true"][aria-label="Edit slide text"]');
  await expect(editor).toBeVisible();
  await editor.fill("Atomic structure");
  await editor.press("End");
  await editor.pressSequentially(" overview");
  await expect(editor).toContainText("Atomic structure overview");

});
