import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Vector Studio creates, persists, and exports an editable design", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === "mobile-chrome", "Layer-list persistence workflow is covered at desktop width; mobile has a compact inspector layout.");
  await page.addInitScript(() => {
    localStorage.setItem("lycium-theme-mode", "light");
  });
  await page.goto("/Lycium/utilities/vector-studio", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("region", { name: "Vector Studio workspace" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.getByRole("textbox", { name: "Design name" }).fill("Vector workflow test");
  await page.getByRole("button", { name: "Rectangle", exact: true }).click();
  await expect(page.getByRole("button", { name: "Rectangle 1" })).toBeVisible();
  await page.getByRole("button", { name: "Ellipse", exact: true }).click();
  await expect(page.getByRole("button", { name: "Ellipse 2" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Ellipse 2" })).toHaveCount(0);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByRole("button", { name: "Ellipse 2" })).toBeVisible();
  await page.waitForFunction(() => {
    const request = indexedDB.open("lycium-vector-studio", 1);
    return new Promise<boolean>((resolve) => {
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction("documents", "readonly");
        const getAll = transaction.objectStore("documents").getAll();
        getAll.onsuccess = () => { const records = getAll.result as Array<{ title?: string; canvas?: { objects?: unknown[] } }>; resolve(records.some((record) => record.title === "Vector workflow test" && (record.canvas?.objects?.length ?? 0) === 2)); db.close(); };
        getAll.onerror = () => { db.close(); resolve(false); };
      };
      request.onerror = () => resolve(false);
    });
  });
  await expect(page.getByRole("status")).toHaveText("Saved");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("textbox", { name: "Design name" })).toHaveValue("Vector workflow test");
  await expect(page.getByRole("button", { name: "Rectangle 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ellipse 2" })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export SVG" }).click();
  const download = await downloadPromise;
  const file = await download.path();
  expect(file).toBeTruthy();
  expect((await readFile(file!, "utf8")).toLowerCase()).toContain("<svg");
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.client);
});

test("Vector Studio remains usable without horizontal overflow on mobile", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.goto("/Lycium/utilities/vector-studio", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("region", { name: "Vector Studio workspace" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("button", { name: "Rectangle", exact: true }).click();
  await expect(page.getByRole("spinbutton", { name: "Object X" })).toHaveValue("150");
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.client);
});
