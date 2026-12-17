import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, isMobile }) => {
  await page.addInitScript(theme => localStorage.setItem("lycium-theme-mode", theme), isMobile ? "dark" : "light");
});

test("a suspended timer keeps wall-clock time and survives reload before logging", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-11T12:00:00Z") });
  await page.goto("/Lycium/utilities/time-tracker");
  await page.getByRole("textbox", { name: "Activity" }).fill("Chemistry review");
  await page.getByRole("textbox", { name: "Project" }).fill("School");
  // Freeze fake time before starting; real time spent reloading must not age the timer.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 10_000));
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop & Log" })).toBeVisible();
  await page.clock.fastForward(65_000);
  await expect(page.getByLabel("Elapsed time 00:01:05")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Activity" })).toHaveValue("Chemistry review");
  await expect(page.getByRole("textbox", { name: "Project" })).toHaveValue("School");
  await expect(page.getByLabel("Elapsed time 00:01:05")).toBeVisible();
  await page.getByRole("button", { name: "Stop & Log" }).click();
  await expect(page.getByRole("region", { name: "Recent time entries" }).getByText("00:01:05", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Start", exact: true })).toBeEnabled();
  await expect(page.getByRole("region", { name: "Recent time entries" }).getByText("00:01:05", { exact: true })).toBeVisible();
});
