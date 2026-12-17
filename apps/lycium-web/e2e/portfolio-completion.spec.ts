import { expect, test } from "@playwright/test";

test("nested website elements can be moved using the inspector", async ({ page }) => {
  await page.goto("/Lycium/utilities/website-builder");
  await expect(page.locator(".ws-studio")).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Website template").selectOption("blank");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "+ section", exact: true }).click();
  await page.getByRole("button", { name: "+ container", exact: true }).click();
  await page.getByRole("button", { name: "+ paragraph", exact: true }).click();
  const destination = page.getByLabel("Move into container");
  await destination.selectOption({ label: "Page root" });
  const nested = await destination.locator("option").filter({ hasText: "section / container" }).getAttribute("value");
  expect(nested).toBeTruthy();
  await destination.selectOption(nested!);
  await expect(page.locator(".ws-node-wrap .ws-node-wrap .ws-node-wrap").getByText("Add your paragraph text here.", { exact: true })).toBeVisible();
  await expect(page.locator(".ws-storage-status")).toHaveText("Project saved");
});

test("existing tables can be altered visually", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/Lycium/utilities/database-studio");
  await page.getByRole("button", { name: "New database" }).click();
  await page.getByLabel("New local PostgreSQL database").fill("Alter verification");
  await page.locator("form").getByRole("button", { name: "Create database" }).click();
  await expect(page.getByText("PostgreSQL is ready.", { exact: false })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Design schema" }).click();
  await page.getByRole("button", { name: "Apply schema" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Design schema" }).click();
  await page.getByRole("button", { name: "Alter existing table" }).click();
  await page.getByRole("button", { name: "Add column", exact: true }).click();
  await page.getByLabel("Column 3 name").fill("email");
  await expect(page.locator(".database-studio-ddl-preview")).toContainText('ADD COLUMN "email" TEXT');
  await page.getByRole("button", { name: "Apply changes" }).click();
  await page.getByRole("button", { name: "Close schema designer" }).click();
  const expandExplorer = page.getByRole("button", { name: "Expand database explorer" });
  if (await expandExplorer.isVisible()) await expandExplorer.click();
  await page.getByRole("button", { name: "Open data from public.students" }).click();
  await expect(page.locator(".database-studio-results-grid")).toContainText("email");
});

test("floor plan draws connected wall segments on the canvas", async ({ page }) => {
  await page.goto("/Lycium/utilities/floor-plan-designer");
  await expect(page.locator(".floor-plan-save-state")).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("button", { name: "Draw connected walls" }).click();
  const room = page.locator('.floor-plan-drawing rect[fill="#fff"]');
  await room.scrollIntoViewIfNeeded();
  const box = await room.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.click(box!.x + box!.width * .4, box!.y + box!.height * .2);
  await page.mouse.click(box!.x + box!.width * .6, box!.y + box!.height * .2);
  await page.getByRole("button", { name: "Finish drawing walls" }).click();
  await expect(page.getByRole("list", { name: "Objects in this plan" })).toContainText("Wall segment 1");
});

test("spreadsheet formats selected cells", async ({ page }) => {
  await page.goto("/Lycium/utilities/spreadsheet-studio");
  await page.getByLabel("B2", { exact: true }).fill("0.25");
  await page.getByLabel("Cell number format").selectOption("0.00%");
  await page.getByLabel("A1", { exact: true }).focus();
  await expect(page.getByLabel("B2", { exact: true })).toHaveValue("25.00%");
});

test("UI Designer nests and extracts frame children", async ({ page }) => {
  await page.goto("/Lycium/utilities/ui-designer");
  await expect(page.locator(".vector-save-state")).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("button", { name: "+ button", exact: true }).click();
  await page.getByRole("button", { name: "Wrap in frame" }).click();
  await page.getByLabel("Extract frame child").selectOption("0");
  await expect(page.getByRole("textbox", { name: "Component text" })).toHaveValue("Continue");
});
