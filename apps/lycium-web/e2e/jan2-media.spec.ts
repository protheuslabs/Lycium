import { expect, test, type Page, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { generateQrArtifacts } from "../src/components/Utilities/qrGeneratorModel";
import { openUtility } from "./fixtures/openUtility";

async function png(page: Page, width: number, height: number): Promise<Buffer> {
  return Buffer.from(await page.evaluate(({ width, height }) => {
    const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d")!; context.fillStyle = "#ff0000"; context.fillRect(0, 0, width, height);
    return canvas.toDataURL("image/png").split(",")[1]!;
  }, { width, height }), "base64");
}

async function drag(page: Page, canvas: Locator, from: [number, number], to: [number, number]) {
  await canvas.scrollIntoViewIfNeeded();
  const bounds = (await canvas.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width * from[0], bounds.y + bounds.height * from[1]);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * to[0], bounds.y + bounds.height * to[1], { steps: 3 });
  await page.mouse.up();
}

test("redactor protects opaque overlap and warns about existing mosaic layers", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-redactor");
  await page.locator('input[type="file"][accept="image/*"]').setInputFiles({ name: "red.png", mimeType: "image/png", buffer: await png(page, 120, 100) });
  const canvas = page.locator(".utility-canvas-wrap canvas");
  await expect(canvas).toHaveAttribute("width", "120");
  await drag(page, canvas, [0.2, 0.2], [0.515, 0.65]);
  await page.getByLabel("Redaction brush").selectOption("pixelate");
  await drag(page, canvas, [0.43, 0.25], [0.8, 0.7]);
  await page.getByLabel("Redaction brush").selectOption("blackout");
  await expect(page.getByText(/Pixelation can leave recognizable details/)).toBeVisible();
  const bytes = await canvas.evaluate((el: HTMLCanvasElement) => Array.from(el.getContext("2d")!.getImageData(60, 50, 1, 1).data));
  expect(bytes).toEqual([9, 13, 20, 255]);
  await page.getByRole("button", { name: "Undo box" }).click();
  await expect(page.getByText(/Pixelation can leave recognizable details/)).toHaveCount(0);
});

test("redactor only selects the newest decoded replacement and blocks old exports while decoding", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-redactor");
  const input = page.locator('input[type="file"][accept="image/*"]');
  const first = await png(page, 30, 20), newest = await png(page, 44, 22);
  await input.setInputFiles({ name: "original.png", mimeType: "image/png", buffer: first });
  await expect(page.getByText(/Loaded original.png/)).toBeVisible();
  await page.evaluate(() => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src")!;
    let delayedFirst = false;
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...descriptor, set(value: string) {
        if (!delayedFirst && value.startsWith("blob:")) {
          delayedFirst = true;
          setTimeout(() => descriptor.set!.call(this, value), 1200);
        } else descriptor.set!.call(this, value);
      },
    });
  });
  await input.setInputFiles({ name: "slow.png", mimeType: "image/png", buffer: first });
  await expect(page.getByRole("button", { name: "Export clean image" })).toBeDisabled();
  await input.setInputFiles({ name: "latest.png", mimeType: "image/png", buffer: newest });
  await expect(page.getByText(/Loaded latest.png/)).toBeVisible();
  await expect(page.locator(".utility-canvas-wrap canvas")).toHaveAttribute("width", "44");
  await page.waitForTimeout(1400);
  await expect(page.getByText(/Loaded latest.png/)).toBeVisible();
  await expect(page.locator(".utility-canvas-wrap canvas")).toHaveAttribute("width", "44");
});

test("image PDF page rotation changes actual fit-page geometry and invalidates stale output", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-to-pdf");
  await page.locator('input[accept="image/png,image/jpeg"]').setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: await png(page, 80, 40) });
  await page.getByRole("button", { name: "Create PDF" }).click();
  await expect(page.getByRole("link", { name: "Download PDF" })).toBeVisible();
  await page.getByRole("button", { name: "Rotate page 1 clockwise" }).click();
  await expect(page.locator(".image-pdf-preview img")).toHaveCSS("object-fit", "contain");
  const card = (await page.locator(".image-pdf-preview").boundingBox())!;
  const thumb = (await page.locator(".image-pdf-preview img").boundingBox())!;
  const upload = (await page.locator(".image-pdf-upload").boundingBox())!;
  const filename = (await page.locator(".image-pdf-filename").boundingBox())!;
  expect(thumb.y).toBeGreaterThanOrEqual(card.y - 1);
  expect(thumb.y + thumb.height).toBeLessThanOrEqual(card.y + card.height + 1);
  expect(thumb.x).toBeGreaterThanOrEqual(card.x - 1);
  expect(thumb.x + thumb.width).toBeLessThanOrEqual(card.x + card.width + 1);
  expect(card.y).toBeGreaterThanOrEqual(upload.y + upload.height);
  expect(filename.y).toBeGreaterThanOrEqual(card.y + card.height);
  await expect(page.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
  await page.getByRole("button", { name: "Create PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download PDF" }).click()]);
  const pdf = await PDFDocument.load(await readFile((await download.path())!));
  expect(pdf.getPage(0).getSize()).toEqual({ width: 40, height: 80 });
});

test("image PDF identifies a corrupt selected page and recovers after removing it", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/pdf-image-converter");
  await page.getByRole("button", { name: "Images → PDF" }).click();
  await page.locator('input[accept="image/png,image/jpeg"]').setInputFiles([
    { name: "valid.png", mimeType: "image/png", buffer: await png(page, 40, 20) },
    { name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not actually a png") },
  ]);
  await page.getByRole("button", { name: "Create PDF" }).click();
  await expect(page.getByText(/Page 2 \(bad.png\) could not be converted/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
  await page.getByRole("button", { name: "Remove image" }).nth(1).click();
  await page.getByRole("button", { name: "Create PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download PDF" }).click()]);
  const pdf = await PDFDocument.load(await readFile((await download.path())!));
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getPage(0).getSize()).toEqual({ width: 40, height: 20 });
});

test("QR accepts multiline text and optional significant whitespace in actual SVG", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/qr-generator");
  const payload = "  Hello\nWorld  ";
  await page.getByLabel("QR link or text").fill(payload);
  await page.getByLabel("Keep leading and trailing whitespace").check();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download SVG" }).click()]);
  expect(await readFile((await download.path())!, "utf8")).toBe(generateQrArtifacts(payload).svg);
  await page.getByLabel("Keep leading and trailing whitespace").uncheck();
  const [trimmed] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download SVG" }).click()]);
  expect(await readFile((await trimmed.path())!, "utf8")).toBe(generateQrArtifacts(payload.trim()).svg);
});

test("QR PNG resolution controls actual raster dimensions without changing symbol data", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/qr-generator");
  const symbol = page.getByRole("img", { name: "Generated QR code" }).locator("svg");
  const before = await symbol.innerHTML();
  await page.getByLabel("PNG resolution").selectOption("8");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PNG" }).click()]);
  const bytes = await readFile((await download.path())!);
  const dimension = generateQrArtifacts("https://lycium.org").size * 8;
  expect(bytes.readUInt32BE(16)).toBe(dimension);
  expect(bytes.readUInt32BE(20)).toBe(dimension);
  expect(await symbol.innerHTML()).toBe(before);
});

test("signature Clear is reversible until a new completed stroke", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/signature-maker");
  const canvas = page.getByLabel("Signature drawing area");
  await drag(page, canvas, [0.2, 0.2], [0.65, 0.65]);
  const original = await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(page.getByRole("button", { name: "PNG", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Restore cleared signature" }).click();
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL())).toBe(original);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await drag(page, canvas, [0.5, 0.5], [0.8, 0.7]);
  await expect(page.getByRole("button", { name: "Restore cleared signature" })).toHaveCount(0);
});

test("signature cannot export or clear unfinished strokes", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/signature-maker");
  const canvas = page.getByLabel("Signature drawing area");
  await drag(page, canvas, [0.2, 0.2], [0.65, 0.65]);
  const bounds = (await canvas.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width * 0.5, bounds.y + bounds.height * 0.4);
  await page.mouse.down();
  await expect(page.getByRole("button", { name: "PNG", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Clear", exact: true })).toBeDisabled();
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "PNG", exact: true })).toBeEnabled();
});

test("duplicate scan preserves checked groups, records partial results and orders by reclaimable bytes", async ({ page }) => {
  await page.addInitScript(() => {
    const size = Object.getOwnPropertyDescriptor(Blob.prototype, "size")!.get!;
    Object.defineProperty(File.prototype, "size", { get() { return (this as File).name.startsWith("large-") ? 256 * 1024 * 1024 + 1 : size.call(this); } });
  });
  await openUtility(page, "/Lycium/utilities/duplicate-file-finder");
  const files = [
    ...["a", "b"].map(name => ({ name: `${name}.txt`, mimeType: "text/plain", buffer: Buffer.from("small") })),
    ...["c", "d", "e"].map(name => ({ name: `${name}.txt`, mimeType: "text/plain", buffer: Buffer.from("1234") })),
    ...["large-a", "large-b"].map(name => ({ name, mimeType: "application/octet-stream", buffer: Buffer.from("synthetic size only") })),
  ];
  await page.locator('.utility-page-workspace input[type="file"]:not([webkitdirectory])').setInputFiles(files);
  await expect(page.getByRole("status")).toContainText("Scanned 5 files · 2 duplicate groups · 3 extra copies (13 B");
  await page.getByText(/Partial results: 2 files/).click();
  await expect(page.getByText(/large-a — Matching-size file/)).toBeVisible();
  const groups = page.locator(".utility-page-workspace article");
  await expect(groups.first()).toContainText("8 B reclaimable");
  await expect(groups.nth(1)).toContainText("5 B reclaimable");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download scan report (JSON)" }).click()]);
  const report = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(report).toMatchObject({ filesSelected: 7, filesScanned: 5, complete: false, redundantCopies: 3, redundantBytes: 13 });
  expect(report.skippedFiles.map((file: { relativePath: string }) => file.relativePath)).toEqual(["large-a", "large-b"]);
  expect(report.groups.map((group: { name: string }[]) => group[0]?.name)).toEqual(["c.txt", "a.txt"]);
});
