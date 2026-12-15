import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { strFromU8, unzipSync } from "fflate";

test("Website Studio keeps its editing workflow honest and exports a selected template", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-theme-mode", "light");
    if (sessionStorage.getItem("lycium-website-test-started") !== "1") {
      localStorage.removeItem("lycium_website_studio_v1");
      sessionStorage.setItem("lycium-website-test-started", "1");
    }
  });
  await page.goto("/Lycium/utilities/website-builder", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".ws-studio")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Visual editing" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Preview" })).toBeVisible();
  await expect(page.getByRole("button", { name: "AI development" })).toHaveCount(0);
  await expect(page.getByText("Assistant generation is not connected yet")).toHaveCount(0);
  await page.getByLabel("Website template").selectOption("saas");
  await expect(page.getByLabel("Website template")).toHaveValue("saas");
  const settingsTab = page.getByRole("button", { name: "Settings", exact: true });
  await settingsTab.click();
  await expect(settingsTab).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Site settings", { exact: true })).toBeVisible({ timeout: 3_000 });
  await page.getByLabel("Primary color").fill("#a21caf");
  await page.getByLabel("Site name").fill("Course platform");
  await expect(page.locator(".ws-storage-status")).toHaveText("Project saved", { timeout: 10_000 });
  await expect(page.getByText("Course platform", { exact: true }).first()).toBeVisible();
  await page.once("dialog", (dialog) => dialog.accept("Course catalog"));
  await page.getByRole("button", { name: "+ Page" }).click();
  await expect(page.getByLabel("Current page")).toContainText("Course catalog");
  await page.once("dialog", (dialog) => dialog.accept("FAQ"));
  await page.getByRole("button", { name: "+ Page" }).click();
  await page.once("dialog", (dialog) => dialog.accept("FAQ"));
  await page.getByRole("button", { name: "+ Page" }).click();
  const exportPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export site" }).click();
  const exportPath = await (await exportPromise).path();
  const archive = unzipSync(new Uint8Array(await readFile(exportPath!)));
  expect(Object.keys(archive).sort()).toEqual(["course-catalog.html", "faq-2.html", "faq.html", "index.html", "lycium-project.json"]);
  const html = strFromU8(archive["index.html"]!);
  expect(html).toContain("<!doctype html>");
  expect(html).toContain("#a21caf");
  expect(html).toContain("Course platform");
  expect(html).toContain('href="course-catalog.html"');
  expect(html).toContain('href="faq.html"');
  expect(strFromU8(archive["course-catalog.html"]!)).toContain("Course catalog");
  expect(strFromU8(archive["faq.html"]!)).toContain("FAQ");
  expect(strFromU8(archive["faq-2.html"]!)).toContain("FAQ");
  const projectExportPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export project" }).click();
  const projectPath = await (await projectExportPromise).path();
  const projectJson = JSON.parse(await readFile(projectPath!, "utf8")) as { project: { name: string; pages: Array<{ name: string }> } };
  expect(projectJson.project.name).toBe("Course platform");
  expect(projectJson.project.pages.map((item) => item.name)).toEqual(["Home", "Course catalog", "FAQ", "FAQ"]);
  await page.getByLabel("Site name").fill("Temporary name");
  const fileChooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Import project" }).click();
  const fileChooser = await fileChooserPromise;
  await fileChooser.setFiles(projectPath!);
  await expect(page.getByLabel("Site name")).toHaveValue("Course platform");
  await expect(page.locator(".ws-storage-status")).toHaveText("Project saved", { timeout: 10_000 });
  await page.getByLabel("Current page").selectOption({ label: "Course catalog" });
  await expect(page.getByLabel("Current page")).toContainText("Course catalog");
  await page.screenshot({ path: testInfo.outputPath(`website-studio-${testInfo.project.name}.png`), fullPage: true });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Website template")).toHaveValue("saas");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Site name")).toHaveValue("Course platform");
  await expect(page.getByLabel("Primary color")).toHaveValue("#a21caf");
  const savedProject = await page.evaluate(async () => {
    const request = indexedDB.open("lycium-website-studio", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const transaction = db.transaction("projects", "readonly");
    type StoredProject = { project?: { name?: string; template?: string; pages?: Array<{ name: string }> } };
    const records = await new Promise<StoredProject[]>((resolve, reject) => { const get = transaction.objectStore("projects").getAll(); get.onsuccess = () => resolve(get.result); get.onerror = () => reject(get.error); });
    db.close();
    return records.find((record) => record.project?.name === "Course platform")?.project;
  });
  expect(savedProject?.template).toBe("saas");
  expect(savedProject?.pages?.map((item) => item.name)).toEqual(["Home", "Course catalog", "FAQ", "FAQ"]);
  const dimensions = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  expect(dimensions.width).toBeLessThanOrEqual(dimensions.client);
});

test("Website Studio migrates the legacy local project into IndexedDB", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-theme-mode", "light");
    localStorage.setItem("lycium_website_studio_v1", JSON.stringify({
      id: "legacy-website",
      name: "SaaS Launch",
      aiInstructions: "",
      tokens: { primary: "#2563eb", bg: "#ffffff", text: "#171717", font: "Inter, system-ui, sans-serif" },
      pages: [{ id: "home", name: "Home", slug: "index.html", nodes: [{ id: "hero", kind: "section", style: {}, children: [{ id: "title", kind: "heading", text: "Legacy homepage", style: {} }] }] }],
    }));
  });
  await page.goto("/Lycium/utilities/website-builder", { waitUntil: "domcontentloaded" });
  await expect(page.locator(".ws-studio")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  await expect(page.getByLabel("Website template")).toHaveValue("saas");
  await expect(page.locator(".ws-storage-status")).toHaveText("Project saved", { timeout: 10_000 });
  const migrated = await page.evaluate(async () => {
    const request = indexedDB.open("lycium-website-studio", 1);
    const db = await new Promise<IDBDatabase>((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
    const transaction = db.transaction("projects", "readonly");
    const records = await new Promise<Array<{ id: string }>>((resolve, reject) => { const get = transaction.objectStore("projects").getAll(); get.onsuccess = () => resolve(get.result); get.onerror = () => reject(get.error); });
    db.close();
    return { exists: records.some((record) => record.id === "legacy-website"), legacyKey: localStorage.getItem("lycium_website_studio_v1") };
  });
  expect(migrated.exists).toBe(true);
  expect(migrated.legacyKey).toBeNull();
});
