import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, isMobile }) => {
  await page.addInitScript(theme => localStorage.setItem("lycium-theme-mode", theme), isMobile ? "dark" : "light");
});

test("dice count is explicit and results keep their original roll settings", async ({ page }) => {
  await page.goto("/Lycium/utilities/dice-simulator");
  const count = page.getByRole("spinbutton", { name: "Dice count" });
  for (const value of ["", "21", "1.5"]) {
    await count.fill(value);
    await expect(page.getByRole("button", { name: /^Roll (dice|21d20|1.5d20)$/ })).toBeDisabled();
  }
  await count.fill("2");
  await page.getByRole("button", { name: "d6", exact: true }).click();
  await page.getByRole("button", { name: "Roll 2d6" }).click();
  const result = page.getByRole("status", { name: "Latest dice roll" });
  await expect(result).toContainText("2d6");
  await expect(result.locator(".dice-roll-values span")).toHaveCount(2);
  for (const die of await result.locator(".dice-roll-values span").all()) await expect(die).toHaveText(/^[1-6]$/);
  await page.getByRole("button", { name: "d20", exact: true }).click();
  await expect(result).toBeVisible();
  await expect(page.getByRole("button", { name: "Roll 2d20" })).toBeEnabled();
});
