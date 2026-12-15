import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Diagram Studio edits, saves, reopens, and exports portable projects", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.goto("/Lycium/utilities/diagram-studio", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("region", { name: "Diagram Studio workspace" })).toBeVisible();
  await expect(page.getByRole("status").first()).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("textbox", { name: "Document name" }).fill("Enrollment flow");
  await page.getByRole("button", { name: "Process", exact: true }).click();
  await page.getByRole("textbox", { name: "Component name" }).fill("Validate request");
  await page.getByRole("button", { name: "Decision", exact: true }).click();
  await expect(page.getByRole("button", { name: "Validate request Process" })).toBeVisible();
  await page.locator(".react-flow__node").nth(0).locator(".react-flow__handle.source").dragTo(page.locator(".react-flow__node").nth(1).locator(".react-flow__handle.target"));
  const connection = page.getByRole("group", { name: /Edge from/ });
  await expect(connection).toHaveCount(1);
  await page.getByRole("textbox", { name: /^Connection label / }).fill("validates");
  await expect(page.getByRole("status").first()).toHaveText("Saved", { timeout: 20_000 });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export diagram" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("enrollment-flow.json");
  const downloadPath = await download.path();
  const exported = JSON.parse(await readFile(downloadPath!, "utf8")) as { nodes: unknown[]; connections: Array<{ label: string }> };
  expect(exported.nodes).toHaveLength(2);
  expect(exported.connections[0]?.label).toBe("validates");
  await page.screenshot({ path: testInfo.outputPath(`diagram-${testInfo.project.name}.png`) });

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("textbox", { name: "Document name" })).toHaveValue("Enrollment flow");
  await expect(page.getByRole("button", { name: "Validate request Process" })).toBeVisible();
  await expect(page.getByRole("group", { name: /Edge from/ })).toHaveCount(1);
  await expect(page.getByRole("textbox", { name: /^Connection label / })).toHaveValue("validates");
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.client);
  if (testInfo.project.name === "mobile-chrome") await expect(page.getByRole("button", { name: "Export diagram" })).toBeVisible();
});

test("Architecture Designer stores architecture-specific components", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.goto("/Lycium/utilities/architecture-designer", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("region", { name: "Architecture Designer workspace" })).toBeVisible();
  await expect(page.getByRole("status").first()).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("button", { name: "Database", exact: true }).click();
  await page.getByRole("textbox", { name: "Component name" }).fill("Course database");
  await page.getByRole("button", { name: "Auto arrange" }).click();
  await expect(page.getByRole("button", { name: "Course database Database" })).toBeVisible();
  await expect(page.getByRole("status").first()).toHaveText("Saved", { timeout: 20_000 });
  await page.screenshot({ path: testInfo.outputPath(`architecture-${testInfo.project.name}.png`) });
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.client);
});
