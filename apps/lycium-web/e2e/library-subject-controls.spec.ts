import { expect, test } from "@playwright/test";

test("Subject browsing supports search, sorting and persistent list view", async ({ page }) => {
  await page.goto("/Lycium/library/subject?subject=Chemistry");
  await expect(page.locator(".library-subject-book").first()).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "List view" }).click();
  await expect(page.locator(".library-subject-grid")).toHaveClass(/is-list/);
  await page.getByLabel("Sort subject publications").selectOption("author");
  await page.getByLabel("Search this subject").fill("General Chemistry");
  await expect(page.locator(".library-subject-book").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
});
