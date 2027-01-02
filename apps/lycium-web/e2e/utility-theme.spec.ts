import { expect, test } from "@playwright/test";

test("standalone utility pages keep the saved color theme after hydration", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark");
  });
  await page.goto("/Lycium/utilities/academic-planner");
  await expect(page.getByRole("heading", { name: "Academic Planner" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme-mode", "dark");

  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Academic Planner" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-theme-mode", "light");
});
