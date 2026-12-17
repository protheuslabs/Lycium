import { expect, test } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";

async function threePagePdf() {
  const doc = await PDFDocument.create();
  for (const width of [300, 400, 500]) doc.addPage([width, 500]);
  return Buffer.from(await doc.save());
}

test("PDF Organizer splits the included pages in their visible order", async ({ page }) => {
  await page.goto("/Lycium/utilities/pdf-organizer");
  await page.getByRole("button", { name: "Organize & Split PDF" }).click();
  await page.getByLabel("Load PDF to organize or split").setInputFiles({
    name: "ordered-pages.pdf",
    mimeType: "application/pdf",
    buffer: await threePagePdf(),
  });
  await expect(page.getByText("Loaded ordered-pages.pdf (3 pages)")).toBeVisible();

  await page.getByRole("button", { name: "Move page 3 left" }).click();
  await page.getByRole("button", { name: "Skip", exact: true }).first().click();
  await page.getByLabel("Pages per split file").fill("1");
  const downloadReady = page.waitForEvent("download");
  await page.getByRole("button", { name: "Split PDF", exact: true }).click();

  const download = await downloadReady;
  expect(download.suggestedFilename()).toBe("ordered-pages-split.zip");
  const path = await download.path();
  expect(path).toBeTruthy();
  const archive = unzipSync(new Uint8Array(await import("node:fs/promises").then(fs => fs.readFile(path!))));
  const parts = Object.keys(archive).sort();
  expect(parts).toEqual(["part-1.pdf", "part-2.pdf"]);
  const widths = await Promise.all(parts.map(async name => {
    const output = await PDFDocument.load(archive[name]!);
    return output.getPage(0).getWidth();
  }));
  expect(widths).toEqual([500, 400]);
  await expect(page.locator(".pdf-organizer-page-card").first()).toHaveClass(/is-skipped/);
});
