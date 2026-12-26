import { expect, test, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";

async function makePdf(widths = [300, 400, 500], signed = false) {
  const pdf = await PDFDocument.create();
  for (const width of widths) pdf.addPage([width, 200]);
  const bytes = Buffer.from(await pdf.save());
  return signed ? Buffer.concat([bytes, Buffer.from("\n% /Type /Sig\n")]) : bytes;
}
async function loadPdf(page: Page, name: string, buffer: Buffer) {
  await page.locator('input[type="file"]').first().setInputFiles({ name, mimeType: "application/pdf", buffer });
}
async function downloaded(page: Page, name: RegExp | string) {
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name }).click()]);
  return { name: file.suggestedFilename(), bytes: await readFile((await file.path())!) };
}

test("PDF compressor only offers a PDF no larger than source and refuses signed mutation", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-compressor");
  const original = await makePdf();
  await loadPdf(page, "source.pdf", original);
  await page.getByRole("button", { name: "Optimize PDF" }).click();
  const link = page.getByRole("link", { name: /Download (original )?PDF/ });
  await expect(link).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const output = await readFile((await download.path())!);
  expect(output.length).toBeLessThanOrEqual(original.length);
  expect((await PDFDocument.load(output)).getPageCount()).toBe(3);
  await loadPdf(page, "signed.pdf", await makePdf([300], true));
  await page.getByRole("button", { name: "Optimize PDF" }).click();
  await expect(page.getByText(/Optimization would invalidate its signatures/)).toBeVisible();
  await expect(link).toHaveCount(0);
});

test("PDF extractor requires explicit pages and signature consent", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-extractor");
  await loadPdf(page, "signed.pdf", await makePdf([300, 400, 500], true));
  const extract = page.getByRole("button", { name: "Extract pages" });
  const range = page.getByLabel("Pages to extract");
  await expect(range).toBeVisible();
  await expect(extract).toBeDisabled();
  await page.getByLabel(/Create an unsigned derivative/).check();
  await range.fill("");
  await expect(extract).toBeDisabled();
  await page.getByRole("button", { name: "All pages" }).click();
  await expect(range).toHaveValue("1-3");
  await range.fill("3, 1");
  await extract.click();
  const link = page.getByRole("link", { name: "Download 2 pages" });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  const pdf = await PDFDocument.load(await readFile((await download.path())!));
  expect(pdf.getPages().map(p => p.getWidth())).toEqual([500, 300]);
});

test("PDF organizer preserves rotations in splits and isolates document undo histories", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-organizer");
  await page.getByRole("button", { name: "Organize & Split PDF" }).click();
  await loadPdf(page, "first.pdf", await makePdf());
  await expect(page.getByText(/Loaded first.pdf/)).toBeVisible();
  await page.getByRole("button", { name: "Rotate page 1", exact: true }).click();
  const result = await downloaded(page, /^Split PDF$/);
  const first = await PDFDocument.load(unzipSync(result.bytes)["part-1.pdf"]);
  expect(first.getPage(0).getRotation().angle).toBe(90);
  await loadPdf(page, "second.pdf", await makePdf([600]));
  await expect(page.getByText(/Loaded second.pdf/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo", exact: true })).toBeDisabled();
  await expect(page.locator(".pdf-organizer-page-card")).toHaveCount(1);
});

test("PDF to Image offers actual ZIP PNGs and removes obsolete exports on input change", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-to-image");
  await loadPdf(page, "pages.pdf", await makePdf());
  await expect(page.getByText(/pages.pdf · 3 pages/)).toBeVisible();
  await page.getByRole("button", { name: "Render PNGs" }).click();
  const zipButton = page.getByRole("button", { name: "Download all PNGs (ZIP)" });
  await expect(zipButton).toBeVisible({ timeout: 30000 });
  const result = await downloaded(page, "Download all PNGs (ZIP)");
  const files = unzipSync(result.bytes);
  expect(Object.keys(files).sort()).toEqual(["page-1.png", "page-2.png", "page-3.png"]);
  for (const bytes of Object.values(files)) expect([...bytes.slice(0, 8)]).toEqual([137,80,78,71,13,10,26,10]);
  await page.getByLabel("Resolution").selectOption("2");
  await expect(zipButton).toHaveCount(0);
  await expect(page.locator(".pdf-image-card")).toHaveCount(0);
});

test("Image Redactor keeps source pixels covered after crop changes", async ({ page }) => {
  await page.goto("/Lycium/utilities/image-redactor");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 200; c.height = 100;
    const ctx = c.getContext("2d")!; ctx.fillStyle = "white"; ctx.fillRect(0, 0, 200, 100);
    return c.toDataURL("image/png").split(",")[1];
  });
  await page.locator('input[type="file"]').first().setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width * .27, box.y + box.height * .2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .5, box.y + box.height * .7);
  await page.mouse.up();
  await page.getByLabel("Crop aspect preset").selectOption("1:1");
  await expect.poll(() => canvas.evaluate(c => (c as HTMLCanvasElement).getContext("2d")!.getImageData(12, 35, 1, 1).data[0])).toBe(9);
  const result = await downloaded(page, "Export clean image");
  expect([...result.bytes.slice(0,8)]).toEqual([137,80,78,71,13,10,26,10]);
});
