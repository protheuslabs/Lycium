import { expect, test } from "@playwright/test";

test("catalog card actions have independent keyboard targets", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Keyboard workflow runs in desktop Chromium.");
  await page.goto("/Lycium/library?view=catalog");
  const card = page.locator(".library-book-card").first();
  await expect(card).toBeVisible();
  const open = card.locator(".library-book-open");
  const save = card.locator("button[aria-pressed]");
  await open.focus();
  await page.keyboard.press("Tab");
  await expect(save).toBeFocused();
  await page.keyboard.press("Space");
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".library-reader")).toHaveCount(0);
});
