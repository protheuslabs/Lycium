import { expect, test } from "@playwright/test";

test("mind and concept map share saved ideas, drag canvas and labeled connections", async ({ page }) => {
  await page.addInitScript(() => { if (!localStorage.getItem("lycium-theme-mode")) localStorage.setItem("lycium-theme-mode", "dark"); });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/Lycium/utilities/mind-concept-map");
  const map = page.locator(".concept-map");
  await expect(map).toBeVisible();
  await expect(map.locator(".react-flow__node")).toHaveCount(1);
  await map.getByLabel("New idea").fill("Sunlight");
  await map.getByLabel("New relationship").fill("powers");
  await map.getByRole("button", { name: "Add idea" }).click();
  await map.getByLabel("New idea").fill("Photosynthesis");
  await map.getByLabel("New relationship").fill("uses");
  await map.getByRole("button", { name: "Add idea" }).click();
  await expect(map.getByRole("button", { name: "Photosynthesis", exact: true })).toBeVisible();
  await map.getByLabel("Relationship source").selectOption({ label: "Photosynthesis" });
  await map.getByLabel("Relationship target").selectOption({ label: "Sunlight" });
  await map.getByLabel("Relationship label").fill("uses energy from");
  await map.getByRole("button", { name: "Add connection" }).click();
  await expect(map.getByLabel("Edit connection label")).toHaveValue("uses energy from");
  await map.getByRole("button", { name: "Concept map" }).click();
  await expect(map.locator(".concept-map-canvas")).toHaveClass(/is-concept/);
  await map.getByLabel("Map title").fill("Plant energy relationships");
  await expect.poll(() => map.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.screenshot({ path: "test-results/mind-concept-map-dark-1280.png", fullPage: true });
  await page.setViewportSize({ width: 412, height: 860 });
  await page.screenshot({ path: "test-results/mind-concept-map-dark-412.png", fullPage: true });
  await page.evaluate(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(map.getByLabel("Map title")).toHaveValue("Plant energy relationships");
  await expect(map.getByLabel("Edit connection label")).toHaveValue("uses energy from");
  await page.screenshot({ path: "test-results/mind-concept-map-light-412.png", fullPage: true });
});

test("shared mapper is discoverable in Quick Tools", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/Lycium/tools/molecule");
  await page.getByRole("button", { name: "Quick Tools" }).click();
  const quick = page.getByRole("dialog", { name: "Quick Tools" });
  await quick.getByRole("textbox", { name: "Search utilities" }).fill("Mind Map and Concept Map");
  await quick.getByRole("button", { name: "Open Mind Map and Concept Map" }).click();
  await expect(page.getByRole("dialog", { name: "Mind Map and Concept Map" }).locator(".concept-map .react-flow__node")).toHaveCount(1);
});
