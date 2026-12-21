import { expect, test } from "@playwright/test";

test("Discover tile actions remain usable outside the shelf and dismiss with Escape", async ({ page }) => {
  await page.goto("/Lycium/library");
  const tile = page.locator(".library-discover-book").first();
  await expect(tile).toBeVisible({ timeout: 30_000 });
  const trigger = tile.locator("summary");
  await trigger.click();
  await expect(tile.getByRole("link", { name: "Publication details" })).toBeVisible();
  await expect(tile.getByRole("link", { name: "Add to collection" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(tile.locator("details")).not.toHaveAttribute("open", "");
});
