import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test.use({ timezoneId: "America/Los_Angeles" });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-23T07:58:00Z") });
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-time-tracker-v1")) {
      localStorage.setItem("lycium-time-tracker-v1", JSON.stringify([
        { id: "example", activity: "Synthetic review", project: "Study", seconds: 3600, endedAt: "2026-12-22T20:00:00Z" },
      ]));
    }
  });
});

test("idle time tracker rolls Today over at local midnight without reload", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/time-tracker");
  const summary = page.locator(".time-tracker-summary");
  await expect(summary.locator("div").filter({ hasText: "Today" })).toContainText("01:00:00");
  await page.clock.fastForward(180_000);
  await expect(summary.locator("div").filter({ hasText: "Today" })).toContainText("00:00:00");
  await expect(summary.locator("div").filter({ hasText: "All time" })).toContainText("01:00:00");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export CSV" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("lycium-time-log-2026-12-23.csv");
});

test("idle time tracker refreshes the date when focus returns after clock jumps", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/time-tracker");
  const today = page.locator(".time-tracker-summary div").filter({ hasText: "Today" });
  await expect(today).toContainText("01:00:00");
  await page.clock.setSystemTime(new Date("2026-12-24T18:00:00Z"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(today).toContainText("00:00:00");
  await expect(page.getByRole("region", { name: "Recent time entries" }).getByText("Synthetic review")).toBeVisible();
});
