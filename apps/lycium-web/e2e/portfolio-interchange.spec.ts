import { expect, test } from "@playwright/test";

test("OCR recognizes a local image and allows editing", async ({ page }) => {
  await page.goto("/Lycium/utilities/ocr-scanner");
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 700; canvas.height = 160;
    const ctx = canvas.getContext("2d")!; ctx.fillStyle = "white"; ctx.fillRect(0, 0, 700, 160);
    ctx.fillStyle = "black"; ctx.font = "bold 58px Arial"; ctx.fillText("HELLO WORLD", 25, 100);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  await page.locator('input[type="file"]').setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") });
  await expect(page.getByText(/Recognition confidence/)).toBeVisible({ timeout: 90000 });
  await expect(page.getByLabel("Extracted text")).toHaveValue(/HELLO WORLD/i);
  await page.getByLabel("Extracted text").fill("Corrected text");
  await expect(page.getByLabel("Extracted text")).toHaveValue("Corrected text");
});

test("spreadsheet imports CSV and exports a workbook", async ({ page }) => {
  await page.goto("/Lycium/utilities/spreadsheet-studio");
  page.on("dialog", dialog => void dialog.accept());
  await page.locator('input[type="file"][accept=".csv,.xlsx"]').setInputFiles({
    name: "data.csv", mimeType: "text/csv", buffer: Buffer.from('Name,Value\nAlpha,42\n'),
  });
  await expect(page.getByText(/Imported 1 sheet/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export XLSX" }).click();
  expect((await download).suggestedFilename()).toBe("workbook.xlsx");
});
