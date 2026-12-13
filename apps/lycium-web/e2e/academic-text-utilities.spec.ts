import { expect, test } from "@playwright/test";

test("keeps a valid time estimate visible while the other rate is edited", async ({ page }) => {
  await page.goto("/Lycium/utilities/reading-time-estimator");
  await page.getByRole("spinbutton", { name: "Word count", exact: true }).fill("120");
  await page.getByRole("spinbutton", { name: "Speaking rate (words/min)", exact: true }).fill("120");
  await page.getByRole("spinbutton", { name: "Reading rate (words/min)", exact: true }).fill("");
  const speaking = page.getByText("Speaking time", { exact: true }).locator("..");
  await expect(speaking).toContainText("1 min 0 sec");
  await expect(page.getByRole("alert").filter({ hasText: "Enter a positive reading rate." })).toBeVisible();
  await page.getByRole("spinbutton", { name: "Word count", exact: true }).fill("");
  await expect(speaking).not.toContainText("1 min 0 sec");
  await expect(page.getByRole("alert").filter({ hasText: "Enter a nonnegative whole number for word count." })).toBeVisible();
});

test("uses consistent character counts for text with emoji", async ({ page }) => {
  await page.goto("/Lycium/utilities/word-counter");
  await page.getByRole("textbox", { name: "Text to count" }).fill("a 🌱 b");
  await expect(page.getByText("Characters", { exact: true }).locator("..")).toContainText("5");
  await expect(page.getByText("Characters without spaces", { exact: true }).locator("..")).toContainText("3");
});
