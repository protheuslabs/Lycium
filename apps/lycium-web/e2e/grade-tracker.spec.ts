import { expect, test } from "@playwright/test";

test("grade tracker direct route persists weighted courses and responds across themes and sizes", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark"); });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/Lycium/utilities/grade-tracker");
  const tracker = page.locator(".grade-tracker");
  await expect(tracker).toBeVisible();
  await page.getByLabel("Course name").fill("Chemistry");
  await page.getByLabel("Course credits").fill("3");
  await page.getByRole("button", { name: "Add course" }).click();
  await page.getByLabel("Course name").fill("Mathematics");
  await page.getByLabel("Course credits").fill("1");
  await page.getByRole("button", { name: "Add course" }).click();
  await page.getByLabel("Mathematics grade").selectOption("B");
  await expect(tracker.locator(".grade-tracker-summary")).toContainText("3.75");
  await page.reload();
  await expect(tracker).toContainText("Chemistry");
  await expect(tracker.locator(".grade-tracker-summary")).toContainText("3.75");
  await page.screenshot({ path: `test-results/grade-tracker-dark-${page.viewportSize()?.width}.png`, fullPage: true });
  await page.setViewportSize({ width: 412, height: 860 });
  await page.screenshot({ path: "test-results/grade-tracker-mobile-dark-412.png", fullPage: true });
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.screenshot({ path: "test-results/grade-tracker-mobile-light-412.png", fullPage: true });
  await expect(page.locator("body")).not.toHaveCSS("overflow-x", "scroll");
});

test("grade tracker is discoverable in Quick Tools", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quick = page.getByRole("dialog", { name: "Quick Tools" });
  await quick.getByRole("textbox", { name: "Search utilities" }).fill("Grade Tracker");
  await quick.getByRole("button", { name: "Open Grade Tracker" }).click();
  await expect(page.getByRole("dialog", { name: "Grade Tracker" }).locator(".grade-tracker")).toBeVisible();
});
