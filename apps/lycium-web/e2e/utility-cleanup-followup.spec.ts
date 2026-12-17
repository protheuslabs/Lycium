import { expect, test } from "@playwright/test";

test("declutter removal can be undone", async ({ page }) => {
  await page.goto("/Lycium/utilities/digital-declutter", { waitUntil: "domcontentloaded" });
  const task = page.locator(".declutter-task").first();
  await task.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Remove completed" }).click();
  await expect(page.locator(".declutter-task")).toHaveCount(4);
  await page.getByRole("button", { name: "Undo removal" }).click();
  await expect(page.locator(".declutter-task")).toHaveCount(5);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".declutter-task").filter({ has: page.getByRole("checkbox", { checked: true }) })).toHaveCount(1);
});

test("distraction corrections update category totals", async ({ page }) => {
  await page.goto("/Lycium/utilities/distraction-log", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Distraction note").fill("Notification");
  await page.getByRole("button", { name: "Log", exact: true }).click();
  await page.getByRole("button", { name: "Edit Notification" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Category").selectOption("Noise");
  await form.getByRole("button", { name: "Save entry" }).click();
  await expect(page.getByText("Most common: Noise (1)")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText("Most common: Noise (1)")).toBeVisible();
});

test("maintenance schedule corrections persist", async ({ page }) => {
  await page.goto("/Lycium/utilities/home-maintenance", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Edit Replace HVAC / Air Filter" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Interval days").fill("60");
  await form.getByRole("button", { name: "Save schedule" }).click();
  await expect(page.getByText(/Every 60 days/)).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(/Every 60 days/)).toBeVisible();
});
