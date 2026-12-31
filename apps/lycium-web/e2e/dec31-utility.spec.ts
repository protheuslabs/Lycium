import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");

test("boolean simplification finds a minimal cover and bounds expression length", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/boolean-algebra");
  const expression = page.getByLabel("Boolean expression");
  await expression.fill("(NOT A AND NOT B AND NOT C AND D) OR (NOT A AND NOT B AND C AND NOT D) OR (NOT A AND B AND NOT C AND NOT D) OR (NOT A AND B AND NOT C AND D) OR (NOT A AND B AND C AND NOT D) OR (A AND NOT B AND NOT C AND NOT D) OR (A AND NOT B AND NOT C AND D) OR (A AND NOT B AND C AND NOT D)");
  const simplified = page.locator(".utility-data-results output");
  await expect(simplified).toBeVisible();
  expect((await simplified.innerText()).split(" + ")).toHaveLength(4);
  await expect(expression).toHaveAttribute("maxlength", "1000");
});

test("screenshot studio accepts pasted screenshot data and can clear it", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/screenshot-studio");
  const workspace = page.locator(".utility-page-workspace");
  await workspace.getByRole("button", { name: "Ocean" }).evaluate((button, encoded) => {
    const data = new DataTransfer();
    data.items.add(new File([Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0))], "pasted.png", { type: "image/png" }));
    button.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, png.toString("base64"));
  await expect(workspace.getByText("Output: 97 × 97 px")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), workspace.getByRole("button", { name: "Export PNG" }).click()]);
  const bytes = await readFile((await download.path())!);
  expect(bytes.readUInt32BE(16)).toBe(97);
  expect(bytes.readUInt32BE(20)).toBe(97);
  await workspace.getByRole("button", { name: "Clear screenshot" }).click();
  await expect(workspace.getByRole("button", { name: "Export PNG" })).toHaveCount(0);
  await workspace.locator('input[type=file]').setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
  await expect(workspace.getByRole("alert")).toHaveText("Choose a nonempty image up to 20 MiB.");
});

test("file converter rejects empty inputs and exports hidden-name PNG with meaningful filename", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/file-converter");
  const workspace = page.locator(".utility-page-workspace");
  const input = workspace.locator('input[type=file]');
  await input.setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
  await expect(workspace.getByRole("alert")).toHaveText("Choose a nonempty image up to 20 MiB.");
  await expect(workspace.getByRole("button", { name: "Convert image" })).toBeDisabled();
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 8; canvas.height = 4;
    canvas.getContext("2d")!.fillRect(0, 0, 8, 4);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  await input.setInputFiles({ name: ".png", mimeType: "image/png", buffer: Buffer.from(data, "base64") });
  await workspace.getByRole("button", { name: "Convert image" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), workspace.getByRole("link", { name: /Download/ }).click()]);
  expect(download.suggestedFilename()).toBe("converted-image.png");
  const bytes = await readFile((await download.path())!);
  expect(bytes.readUInt32BE(16)).toBe(8);
  expect(bytes.readUInt32BE(20)).toBe(4);
});

test("OCR rejects empty file and clears manual corrections without claiming recognition", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/ocr-scanner");
  const workspace = page.locator(".utility-page-workspace");
  await workspace.locator('input[type=file]').setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
  await expect(workspace.getByRole("status")).toHaveText("Choose a nonempty image up to 20 MiB.");
  await workspace.getByLabel("Extracted text").fill("manual correction");
  await workspace.getByRole("button", { name: "Clear scan" }).click();
  await expect(workspace.getByLabel("Extracted text")).toHaveValue("");
  await expect(workspace.getByRole("button", { name: "Download" })).toBeDisabled();
});

test("generated dataset shows actual seeded points and updates the plot when rows change", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/random-dataset-generator");
  const workspace = page.locator(".utility-page-workspace");
  const plot = workspace.getByRole("img", { name: /Generated data/ });
  await expect(plot.locator("circle")).toHaveCount(20);
  await workspace.getByLabel("Rows (1–1,000)").fill("1");
  await expect(plot.locator("circle")).toHaveCount(1);
  await expect(plot.locator("circle")).toHaveAttribute("cx", "300");
  await expect(plot.locator("circle")).toHaveAttribute("cy", "107.5");
  await expect(workspace.getByText("Least-squares fit")).toHaveCount(0);
});

test("design helper exports a reduced aspect-ratio declaration from actual dimensions", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/design-helpers");
  const workspace = page.locator(".utility-page-workspace");
  await expect(workspace.getByLabel("CSS aspect ratio")).toHaveValue("aspect-ratio: 16 / 9;");
  await workspace.getByRole("button", { name: "4:3", exact: true }).click();
  await expect(workspace.getByLabel("CSS aspect ratio")).toHaveValue("aspect-ratio: 4 / 3;");
  await workspace.getByLabel("Width (px)").fill("250");
  await expect(workspace.getByLabel("CSS aspect ratio")).toHaveValue("aspect-ratio: 5 / 6;");
});
