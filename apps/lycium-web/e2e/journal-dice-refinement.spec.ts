import { expect, test } from "@playwright/test";

test("Daily Journal restores a date entry and exposes local save state", async ({ page }) => {
  await page.goto("/Lycium/utilities/daily-journal");
  await expect(page.getByRole("heading", { name: "Daily Journal" })).toBeVisible();
  const entry = page.getByRole("textbox", { name: "Journal entry" });
  await entry.fill("A note for today.");
  await expect(page.getByRole("status")).toContainText("Saved locally");
  await page.reload();
  await expect(entry).toHaveValue("A note for today.");
});

test("Dice Simulator displays individual values and recent frequency", async ({ page }) => {
  await page.goto("/Lycium/utilities/dice-simulator");
  await expect(page.getByRole("heading", { name: /Dice.*Probability/i })).toBeVisible();
  await page.getByRole("button", { name: "Roll 2d20" }).click();
  await expect(page.getByRole("status", { name: "Latest dice roll" })).toBeVisible();
  await expect(page.getByText("2 dice across up to 10 rolls")).toBeVisible();
});
