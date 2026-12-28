import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { openUtility } from "./fixtures/openUtility";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");

test("image converter bounds output dimensions and rejects a broken replacement", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-converter");
  const input = page.getByLabel("Select image", { exact: true });
  await input.setInputFiles({ name: "pixel.png", mimeType: "image/png", buffer: png });
  const width = page.getByLabel("Width (px)");
  await expect(width).toHaveValue("1");
  await width.fill("9000");
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("whole width");
  await expect(page.getByRole("button", { name: "Convert & Download" })).toBeDisabled();
  await width.fill("8");
  await page.getByRole("combobox", {name: /^Format/}).selectOption("image/png");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Convert & Download" }).click()]);
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  expect(bytes.readUInt32BE(16)).toBe(8);
  expect(bytes.readUInt32BE(20)).toBe(8);
  await expect(page.getByText("Exported size:", { exact: false })).toBeVisible();
  await width.fill("3");
  await expect(page.getByText("Exported size:", { exact: false })).toHaveCount(0);
  await input.setInputFiles({ name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toBeVisible();
  await expect(page.getByRole("button", { name: "Convert & Download" })).toHaveCount(0);
});

test("favicon rejects blank glyph and keeps composed emoji intact in SVG", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/favicon-generator");
  const input = page.getByLabel("Letter / Emoji");
  await input.fill(" ");
  await expect(page.getByRole("button", { name: "Download scalable SVG" })).toBeDisabled();
  await input.fill("👩‍💻🚀");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download scalable SVG" }).click()]);
  expect(await readFile((await download.path())!, "utf8")).toContain(">👩‍💻🚀</text>");
  const [raster] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).first().click()]);
  expect((await readFile((await raster.path())!)).readUInt32BE(16)).toBe(16);
});

test("combined PDF converter reuses selected page and printable layout workflows", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/pdf-image-converter");
  const doc = await PDFDocument.create(); doc.addPage([100, 100]); doc.addPage([200, 100]);
  await page.getByLabel("Select PDF").setInputFiles({ name: "two.pdf", mimeType: "application/pdf", buffer: Buffer.from(await doc.save()) });
  await page.getByLabel("Pages", { exact: true }).fill("2");
  await page.getByRole("button", { name: "Render PNGs" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "PNG" }).click()]);
  const pageBytes = await readFile((await download.path())!);
  expect(pageBytes.readUInt32BE(16)).toBe(300);
  expect(pageBytes.readUInt32BE(20)).toBe(150);
  await page.getByRole("button", { name: "Images → PDF" }).click();
  await page.locator('input[accept="image/png,image/jpeg"]').setInputFiles([{ name: "one.png", mimeType: "image/png", buffer: png }, { name: "two.png", mimeType: "image/png", buffer: png }]);
  await page.getByLabel("Page size").selectOption("letter");
  await page.getByLabel("Page orientation").selectOption("landscape");
  await page.getByRole("button", { name: "Create PDF" }).click();
  const [pdfDownload] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download PDF" }).click()]);
  const result = await PDFDocument.load(await readFile((await pdfDownload.path())!));
  expect(result.getPages().map(p => p.getSize())).toEqual([{ width: 792, height: 612 }, { width: 792, height: 612 }]);
  await page.getByRole("button", { name: "PDF → PNG" }).click();
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("2");
  await expect(page.getByRole("link", { name: "PNG" })).toBeVisible();
});

test("duplicate scan cancellation suppresses late results and allows a subsequent scan", async ({ page }) => {
  await page.addInitScript(() => {
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = async (...args) => { await new Promise(resolve => setTimeout(resolve, 500)); return digest(...args); };
  });
  await openUtility(page, "/Lycium/utilities/duplicate-file-finder");
  const input = page.locator('.utility-page-workspace input[type="file"]:not([webkitdirectory])');
  const files = [{ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("same") }, { name: "b.txt", mimeType: "text/plain", buffer: Buffer.from("same") }];
  await input.setInputFiles(files);
  await page.getByRole("button", { name: "Cancel scan" }).click();
  await expect(page.getByRole("status")).toContainText("Scan cancelled");
  await input.setInputFiles(files);
  await expect(page.getByRole("status")).toContainText("1 duplicate groups");
  await expect(page.getByRole("button", { name: "Download scan report (JSON)" })).toBeVisible();
});

test("CSS shadow supports transparent and opaque endpoints", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/design-helpers");
  const opacity = page.getByRole("slider", { name: /Opacity/ });
  await opacity.press("Home");
  await expect(page.getByRole("textbox", { name: "CSS box-shadow" })).toHaveValue(/rgba\(15, 23, 42, 0\)/);
  await opacity.press("End");
  await expect(page.getByRole("textbox", { name: "CSS box-shadow" })).toHaveValue(/rgba\(15, 23, 42, 1\)/);
});
