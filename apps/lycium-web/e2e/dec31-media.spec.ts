import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";

async function samplePdf() {
  const pdf = await PDFDocument.create();
  for (const width of [300,400,500]) pdf.addPage([width, 200]);
  return Buffer.from(await pdf.save());
}
async function uploadPdf(page: Page, buffer: Buffer, name = "sample.pdf") {
  await page.locator('input[type="file"]').first().setInputFiles({ name, mimeType: "application/pdf", buffer });
}

test("PDF compressor rejects an empty replacement before optimization", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-compressor");
  await uploadPdf(page, await samplePdf());
  await page.getByRole("button", { name: "Optimize PDF" }).click();
  await expect(page.getByRole("link", { name: /Download (original )?PDF/ })).toBeVisible();
  await uploadPdf(page, Buffer.alloc(0), "empty.pdf");
  await expect(page.getByRole("alert").filter({hasText:"non-empty PDF"})).toContainText("non-empty PDF");
  await expect(page.getByRole("button", { name: "Optimize PDF" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Download (original )?PDF/ })).toHaveCount(0);
});

test("PDF extractor exposes output order and quick last-page selection", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-extractor");
  await uploadPdf(page, await samplePdf());
  await page.getByLabel("Pages to extract").fill("3, 1, 3");
  await expect(page.getByText("Output order: 3, 1, 3")).toBeVisible();
  await page.getByRole("button", { name: "Last page" }).click();
  await expect(page.getByLabel("Pages to extract")).toHaveValue("3");
  await page.getByRole("button", { name: "Extract pages" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download 1 page" }).click()]);
  const pdf = await PDFDocument.load(await readFile((await download.path())!));
  expect(pdf.getPages().map(p => p.getWidth())).toEqual([500]);
});

test("PDF organizer retains selection identity when duplicating a preceding page", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-organizer");
  await page.getByRole("button", { name: "Organize & Split PDF" }).click();
  await uploadPdf(page, await samplePdf());
  await expect(page.getByText(/Loaded sample.pdf/)).toBeVisible();
  const cards = page.locator(".pdf-organizer-page-card");
  await cards.nth(2).getByRole("checkbox").check();
  await page.getByRole("button", { name: "Duplicate page 1", exact:true }).click();
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(3).getByRole("checkbox")).toBeChecked();
  await expect(cards.nth(2).getByRole("checkbox")).not.toBeChecked();
  await page.getByRole("button", { name: "Rotate selected (1)" }).click();
  await expect(cards.nth(3)).toContainText("90°");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save organized PDF" }).click()]);
  const pdf = await PDFDocument.load(await readFile((await download.path())!));
  expect(pdf.getPages().map(p => p.getRotation().angle)).toEqual([0,0,0,90]);
  await uploadPdf(page, Buffer.from("not a PDF"), "bad.pdf");
  await expect(page.getByRole("alert").filter({hasText:"bad.pdf does not start with a valid %PDF header."})).toBeVisible();
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Save organized PDF" })).toHaveCount(0);
});

test("PDF to Image writes real JPG bytes and ZIP names, and invalidates output on format changes", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-to-image");
  await uploadPdf(page, await samplePdf());
  await expect(page.getByText(/sample.pdf · 3 pages/)).toBeVisible();
  await page.getByLabel("Format").selectOption("jpeg");
  await page.getByRole("button", { name: "Render JPGs" }).click();
  const zip = page.getByRole("button", { name: "Download all JPGs (ZIP)" });
  await expect(zip).toBeVisible({ timeout: 30000 });
  const [download] = await Promise.all([page.waitForEvent("download"), zip.click()]);
  const files = unzipSync(await readFile((await download.path())!));
  expect(Object.keys(files).sort()).toEqual(["page-1.jpg","page-2.jpg","page-3.jpg"]);
  for (const bytes of Object.values(files)) expect([...bytes.slice(0,3)]).toEqual([255,216,255]);
  await page.getByRole("button", { name: "Last page" }).click();
  await expect(page.getByLabel("Pages", { exact: true })).toHaveValue("3");
  await expect(zip).toHaveCount(0);
  await page.getByRole("button", { name: "Render JPGs" }).click();
  await expect(page.locator(".pdf-image-card")).toHaveCount(1);
  await expect(page.locator(".pdf-image-card")).toContainText("Page 3");
  await page.getByLabel("Format").selectOption("png");
  await expect(page.locator(".pdf-image-card")).toHaveCount(0);
});

test("Speech Studio rejects malformed UTF-8 without altering the script, then imports valid Unicode", async ({ page }) => {
  await page.goto("/Lycium/utilities/text-to-speech-reader");
  const script = page.getByLabel("Text to turn into speech");
  await script.fill("Existing passage.");
  const file = page.getByLabel("Script text file");
  await file.setInputFiles({ name: "broken.txt", mimeType: "text/plain", buffer: Buffer.from([255,254,65]) });
  await expect(page.getByText("Choose a readable UTF-8 plain-text script.")).toBeVisible();
  await expect(script).toHaveValue("Existing passage.");
  await file.setInputFiles({ name: "good.txt", mimeType: "text/plain", buffer: Buffer.from("\uFEFFCafé — 漢字") });
  await expect(script).toHaveValue("Existing passage.\n\nCafé — 漢字");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download TXT" }).click()]);
  expect(await readFile((await download.path())!, "utf8")).toBe("Existing passage.\n\nCafé — 漢字");
});

test("PDF compressor reports actual byte savings for an optimizable PDF", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-compressor");
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 12; i++) pdf.addPage([300,200]).drawText("Fixture " + i);
  const input = Buffer.from(await pdf.save({useObjectStreams: false}));
  await uploadPdf(page, input);
  await page.getByRole("button", { name: "Optimize PDF" }).click();
  const link = page.getByRole("link", { name: "Download PDF", exact: true });
  await expect(link).toBeVisible();
  await expect(page.getByText(/saved \(.*% smaller\)/)).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const bytes = await readFile((await download.path())!);
  expect(bytes.length).toBeLessThan(input.length);
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(12);
});
