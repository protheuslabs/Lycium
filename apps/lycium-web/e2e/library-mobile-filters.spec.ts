import { expect, test } from "@playwright/test";

test("catalog filters support keyboard dismissal and reset", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium", "Keyboard test runs once.");
  await page.goto("/Lycium/library?view=catalog");
  const filters = page.locator(".library-extra-filters");
  const summary = filters.locator("summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(filters).toHaveAttribute("open", "");
  await page.keyboard.press("Tab");
  const select = filters.locator("select").first();
  await expect(select).toBeFocused();
  const value = await select.locator("option").nth(1).getAttribute("value");
  await select.selectOption(value!);
  await page.keyboard.press("Escape");
  await expect(summary).toBeFocused();
  await expect(filters).not.toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await filters.getByRole("button", { name: "Clear filters" }).focus();
  await page.keyboard.press("Enter");
  await expect(select).toHaveValue("");
  await summary.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(filters).not.toHaveAttribute("open", "");
});

test("narrow catalog controls share a row without overflow", async ({ page }, info) => {
  test.skip(info.project.name !== "chromium", "Explicit viewport test.");
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/Lycium/library?view=catalog");
  const sort = page.getByLabel("Sort books");
  const layout = page.getByRole("group", { name: "Catalog layout" });
  const density = page.getByLabel("Grid density");
  await expect(sort).toBeVisible();
  const boxes = await Promise.all([sort.boundingBox(), layout.boundingBox(), density.boundingBox()]);
  expect(Math.max(...boxes.map(box => box!.y)) - Math.min(...boxes.map(box => box!.y))).toBeLessThan(8);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});

test("mobile catalog filters stay within the viewport and reset", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chrome", "Mobile layout only.");
  await page.goto("/Lycium/library?view=catalog");
  const filters = page.locator(".library-extra-filters");
  await filters.locator("summary").click();
  const panel = filters.locator(".library-extra-filters-panel");
  await expect(panel).toBeVisible();
  const bounds = await panel.boundingBox();
  const viewport = page.viewportSize()!;
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width + 1);
  const select = panel.locator("select").first();
  const value = await select.locator("option").nth(1).getAttribute("value");
  await select.selectOption(value!);
  await panel.getByRole("button", { name: "Clear filters" }).click();
  await expect(select).toHaveValue("");
  await select.focus();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(filters.locator("summary")).toBeFocused();
  await filters.locator("summary").click();
  await page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" }).click();
  await expect(panel).toBeHidden();
});
