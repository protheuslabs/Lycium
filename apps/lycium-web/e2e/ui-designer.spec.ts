import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("UI Designer creates, edits, and persists isolated device artboards", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "light"));
  await page.goto("/Lycium/utilities/ui-designer", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "UI Designer" })).toBeVisible();
  await expect(page.locator(".vector-save-state")).toHaveText("Saved", { timeout: 20_000 });
  await page.getByRole("textbox", { name: "Design name" }).fill("Enrollment sign in");
  await page.getByRole("button", { name: "Mobile frame" }).click();
  await page.getByRole("button", { name: "+ button", exact: true }).click();
  await page.getByRole("textbox", { name: "Component text" }).fill("Continue to course");
  const exportPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export project" }).click();
  const exportPath = await (await exportPromise).path();
  const exported = JSON.parse(await readFile(exportPath!, "utf8")) as { kind?: string; title?: string };
  expect(exported.kind).toBe("ui");
  expect(exported.title).toBe("Enrollment sign in");
  await expect(page.locator(".vector-save-state")).toHaveText("Saved", { timeout: 20_000 });
  const persisted = await page.evaluate(async () => {
    const request = indexedDB.open("lycium-vector-studio", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const transaction = db.transaction("documents", "readonly");
    const records = await new Promise<Array<{ kind?: string; title?: string; canvas?: { objects?: Array<{ name?: string; objects?: Array<{ text?: string }> }> } }>>((resolve, reject) => { const get = transaction.objectStore("documents").getAll(); get.onsuccess = () => resolve(get.result); get.onerror = () => reject(get.error); });
    db.close();
    return records.find((record) => record.kind === "ui" && record.title === "Enrollment sign in");
  });
  expect(persisted?.canvas?.objects?.some((object) => object.name === "Artboard · Mobile")).toBe(true);
  expect(persisted?.canvas?.objects?.some((object) => object.name === "[ui] Button" && object.objects?.some((child) => child.text === "Continue to course"))).toBe(true);
  await page.screenshot({ path: testInfo.outputPath(`ui-designer-${testInfo.project.name}.png`), fullPage: true });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("textbox", { name: "Design name" })).toHaveValue("Enrollment sign in");
  if (testInfo.project.name !== "mobile-chrome") await expect(page.getByRole("button", { name: "[ui] Button" })).toBeVisible();
  const viewport = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(viewport.width).toBeLessThanOrEqual(viewport.client);
});
