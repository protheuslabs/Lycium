import { expect, test } from "@playwright/test";

test("sleep planner never treats a cleared schedule as midnight", async ({ page }) => {
  await page.goto("/Lycium/utilities/sleep-planner", { waitUntil: "domcontentloaded" });
  await page.locator('.utility-page-workspace[data-utility-ready="true"]').waitFor();
  const time = page.getByLabel("Target wake-up time");
  await expect(page.locator(".sleep-cycle-card")).toHaveCount(4);
  await time.fill("");
  await expect(page.locator(".sleep-cycle-card")).toHaveCount(0);
  await expect(page.locator(".sleep-planner").getByRole("alert")).toContainText("Enter a valid time");
  await time.fill("00:00");
  await expect(page.locator(".sleep-cycle-card")).toHaveCount(4);
  await expect(page.locator(".sleep-cycle-card").first()).toContainText("2:45 PM");
  await expect(page.locator(".sleep-cycle-card").first()).toContainText("Previous day");
});

test("sleep planner refuses invalid parameters without silently clamping them", async ({ page }) => {
  await page.goto("/Lycium/utilities/sleep-planner", { waitUntil: "domcontentloaded" });
  await page.locator('.utility-page-workspace[data-utility-ready="true"]').waitFor();
  const buffer = page.getByLabel("Fall-asleep buffer (minutes)");
  const length = page.getByLabel("Assumed sleep-cycle length");
  await buffer.fill("61");
  await expect(page.locator(".sleep-cycle-card")).toHaveCount(0);
  await expect(page.locator(".sleep-planner").getByRole("alert")).toContainText("0–60");
  await buffer.fill("0");
  await expect(page.locator(".sleep-cycle-card")).toHaveCount(4);
  await length.fill("");
  await expect(page.locator(".sleep-cycle-card")).toHaveCount(0);
  await expect(page.locator(".sleep-planner").getByRole("alert")).toContainText("70–110");
  await length.fill("90");
  await expect(page.locator(".sleep-cycle-card").first()).toContainText("10:00 PM");
  await expect(page.locator(".sleep-cycle-card").first()).toContainText("Previous day");
});
