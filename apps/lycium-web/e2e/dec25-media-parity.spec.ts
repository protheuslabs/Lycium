import { expect, test } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { openUtility } from "./fixtures/openUtility";

test("duplicate scan includes nested paths and exports redundant-copy evidence", async ({ page }, testInfo) => {
  const directory = testInfo.outputPath("selected-folder");
  await mkdir(join(directory, "sub"), { recursive: true });
  await writeFile(join(directory, "notes.txt"), "same");
  await writeFile(join(directory, "sub", "notes.txt"), "same");
  await writeFile(join(directory, "different.txt"), "else");
  await openUtility(page, "/Lycium/utilities/duplicate-file-finder");
  await page.getByLabel("Choose folder to scan").setInputFiles(directory);
  await expect(page.getByRole("status")).toContainText("3 files");
  await expect(page.getByRole("status")).toContainText("1 duplicate groups · 1 extra copies (4 B");
  await expect(page.getByText("selected-folder/notes.txt", { exact: true })).toBeVisible();
  await expect(page.getByText("selected-folder/sub/notes.txt", { exact: true })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download scan report (JSON)" }).click()]);
  const report = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(report.filesScanned).toBe(3);
  expect(report.redundantCopies).toBe(1);
  expect(report.redundantBytes).toBe(4);
  expect(report.groups).toHaveLength(1);
  expect(report.groups[0].map((f: { relativePath: string }) => f.relativePath).sort()).toEqual(["selected-folder/notes.txt", "selected-folder/sub/notes.txt"]);
  expect(report.groups[0][0].hash).toMatch(/^[0-9a-f]{64}$/);
});

test("image-to-PDF exports printable pages and invalidates stale downloads when layout changes", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-to-pdf");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
  await page.locator(".utility-page-workspace input[type=file]").setInputFiles([
    { name: "first.png", mimeType: "image/png", buffer: png },
    { name: "second.png", mimeType: "image/png", buffer: png },
  ]);
  await page.getByLabel("Page size").selectOption("letter");
  await page.getByLabel("Page orientation").selectOption("landscape");
  await page.getByLabel("Page margin").selectOption("36");
  await page.getByRole("button", { name: "Create PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download PDF" }).click()]);
  const pdf = await PDFDocument.load(await readFile((await download.path())!));
  expect(pdf.getPageCount()).toBe(2);
  expect(pdf.getPages().map(p => p.getSize())).toEqual([{ width: 792, height: 612 }, { width: 792, height: 612 }]);
  await page.getByLabel("Page size").selectOption("fit");
  await expect(page.getByLabel("Page orientation")).toBeDisabled();
  await expect(page.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
  await page.getByRole("button", { name: "Create PDF" }).click();
  const [fitted] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download PDF" }).click()]);
  const fitPdf = await PDFDocument.load(await readFile((await fitted.path())!));
  expect(fitPdf.getPage(0).getSize()).toEqual({ width: 73, height: 73 });
});

test("aspect ratio lock supports two-way scaling and preset changes", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/design-helpers");
  const width = page.getByLabel("Width (px)"), height = page.getByLabel("Height (px)");
  await page.getByLabel("Lock aspect ratio").check();
  await width.fill("1280");
  await expect(height).toHaveValue("720");
  await height.fill("360");
  await expect(width).toHaveValue("640");
  await page.getByRole("button", { name: "4:3", exact: true }).click();
  await width.fill("800");
  await expect(height).toHaveValue("600");
  await page.getByLabel("Lock aspect ratio").uncheck();
  await width.fill("900");
  await expect(height).toHaveValue("600");
});

test("box shadow supports horizontal and inset options in generated CSS and preview", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/design-helpers");
  await page.getByRole("slider", { name: "Horizontal shadow offset" }).press("ArrowRight");
  await page.getByLabel("Inset shadow").check();
  const css = page.getByRole("textbox", { name: "CSS box-shadow" });
  await expect(css).toHaveValue("box-shadow: inset 1px 10px 24px 0px rgba(15, 23, 42, 0.18);");
  const preview = page.getByText("Preview", { exact: true });
  await expect(preview).toHaveCSS("box-shadow", "rgba(15, 23, 42, 0.18) 1px 10px 24px 0px inset");
});

test("non-text contrast reports the separate 3-to-1 threshold using original colors", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/color-contrast-studio");
  const result = page.getByRole("region", { name: "WCAG contrast results" });
  const check = result.getByText("AA · non-text objects & controls", { exact: true }).locator("..");
  await page.getByLabel("Background hex").fill("#fff");
  await page.getByLabel("Foreground hex").fill("#888");
  await expect(check).toContainText("Pass");
  await expect(result.getByText("AA · normal text", { exact: true }).locator("..")).toContainText("Fail");
  await page.getByRole("button", { name: "Deutan", exact: true }).click();
  await expect(check).toContainText("Pass");
  await page.getByLabel("Foreground hex").fill("#999");
  await expect(check).toContainText("Fail");
  await page.getByLabel("Foreground hex").fill("invalid");
  await expect(result).toHaveCount(0);
});
