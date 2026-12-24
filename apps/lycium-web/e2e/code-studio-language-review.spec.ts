import { expect, test } from "@playwright/test";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("TypeScript fixes are reviewed before changing source", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read", "write"]);
  await page.evaluate(() => window.lyciumCodeStudio!.invoke("write", { path: "review.ts", content: "const value = Math.maxx(1);" }));
  await page.getByRole("button", { name: "review.ts", exact: true }).first().click();
  const editor = page.locator(".cm-content").first();
  await expect(editor).toContainText("maxx");
  await editor.click();
  await page.keyboard.press("End");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  // Playwright does not infer the shifted letter from the modifier; a real Shift+A sends key "A".
  await page.keyboard.press("ControlOrMeta+Shift+A");
  const review = page.locator(".cp-change-review-panel");
  await expect(review).toContainText("Review proposed changes", { timeout: 60_000 });
  expect(await page.evaluate(() => window.lyciumCodeStudio!.readFile("review.ts"))).toContain("maxx");
  await review.getByRole("button", { name: "Accept file" }).click();
  await expect.poll(() => page.evaluate(() => window.lyciumCodeStudio!.readFile("review.ts"))).not.toContain("maxx");
});
