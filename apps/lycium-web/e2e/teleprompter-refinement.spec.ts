import { expect, test } from "@playwright/test";

test("Teleprompter keyboard controls work without stealing script editing keys", async ({ page }) => {
  await page.goto("/Lycium/utilities/teleprompter");
  const script = page.getByRole("textbox", { name: "Script" });
  const scriptText = Array.from({ length: 40 }, (_, index) => `Line ${index + 1} explains the presentation carefully.`).join("\n");
  await script.fill(scriptText);
  await script.press("Space");
  await expect(script).toHaveValue(`${scriptText} `);

  await page.getByRole("heading", { name: "Teleprompter" }).click();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText("Scroll speed (45 px/s)")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText("Scroll speed (40 px/s)")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();

  const stage = page.locator(".teleprompter-stage");
  await expect(stage).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
});
