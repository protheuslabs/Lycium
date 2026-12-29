import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { openUtility } from "./fixtures/openUtility";

test("email QR supports an optional message and rejects malformed recipients", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/qr-generator");
  await page.getByRole("button", { name: "Email", exact: true }).click();
  await page.getByLabel("Email address").fill("test@example.org?bcc=other@example.org");
  await expect(page.getByRole("alert").filter({ hasText: "recipient email" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download SVG" })).toHaveCount(0);
  await page.getByLabel("Email address").fill("test@example.org");
  const qr = page.getByRole("img", { name: "Generated QR code" }).locator("svg");
  const before = await qr.innerHTML();
  await page.getByLabel("Message (optional)").fill("Hello & thank you!");
  await expect.poll(() => qr.innerHTML()).not.toBe(before);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download SVG" }).click()]);
  expect(await readFile((await download.path())!, "utf8")).toContain("<svg");
});

test("barcode SVG export has a standalone SVG namespace and PNG renders", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/barcode-generator");
  const [svg] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "SVG", exact: true }).click()]);
  const text = await readFile((await svg.path())!, "utf8");
  expect(text).toContain('xmlns="http://www.w3.org/2000/svg"');
  const [png] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "PNG", exact: true }).click()]);
  expect((await readFile((await png.path())!)).subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
});

test("checksum clears previous verification when importing a malformed manifest", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/file-checksum");
  const content = Buffer.from("abc");
  const digest = createHash("sha256").update(content).digest("hex");
  await page.getByLabel("Select file to hash").setInputFiles({ name: "test.txt", mimeType: "text/plain", buffer: content });
  const expected = page.getByLabel("Expected SHA-256");
  await expect(expected).toBeVisible();
  await expected.fill(digest);
  await expect(page.getByText("Digest matches", { exact: true })).toBeVisible();
  await page.getByLabel("Load checksum manifest").setInputFiles({ name: "bad.sha256", mimeType: "text/plain", buffer: Buffer.from("SHA256 (test.txt) = " + digest + " garbage") });
  await expect(page.getByRole("alert").filter({ hasText: "valid SHA-256" })).toBeVisible();
  await expect(expected).toHaveValue("");
  await expect(page.getByText("Digest matches", { exact: true })).toHaveCount(0);
});

test("redactor bounds portrait output and refuses mismatched export format", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-redactor");
  const b64 = await page.evaluate(() => { const canvas = document.createElement("canvas"); canvas.width = 200; canvas.height = 5000; return canvas.toDataURL().split(",")[1]!; });
  await page.locator('input[type="file"][accept="image/*"]').setInputFiles({ name: "tall.png", mimeType: "image/png", buffer: Buffer.from(b64, "base64") });
  const canvas = page.locator(".utility-canvas-wrap canvas");
  await expect(canvas).toHaveAttribute("height", "4096");
  await expect(canvas).toHaveAttribute("width", "164");
  await page.getByLabel("Output format").selectOption("image/webp");
  await page.evaluate(() => { const native = HTMLCanvasElement.prototype.toBlob; HTMLCanvasElement.prototype.toBlob = function(cb) { native.call(this, cb, "image/png"); }; });
  await page.getByRole("button", { name: "Export clean image" }).click();
  await expect(page.getByText("The selected format could not be exported. Try PNG instead.")).toBeVisible();
});

test("signature retains release coordinates and discards a cancelled stroke", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/signature-maker");
  const canvas = page.getByLabel("Signature drawing area");
  await canvas.scrollIntoViewIfNeeded();
  await canvas.evaluate(el => el.addEventListener("pointerdown", event => { (el as HTMLElement).dataset.testPointerId = String((event as PointerEvent).pointerId); }));
  const bounds = (await canvas.boundingBox())!;
  const start = { x: bounds.x + bounds.width * 0.25, y: bounds.y + bounds.height * 0.5 };
  const end = { x: bounds.x + bounds.width * 0.75, y: start.y };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await canvas.dispatchEvent("pointerup", { pointerId: Number(await canvas.getAttribute("data-test-pointer-id")), clientX: end.x, clientY: end.y, pointerType: "mouse" });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "PNG", exact: true })).toBeEnabled();
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.getContext("2d")!.getImageData(600, 150, 1, 1).data[3])).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await canvas.dispatchEvent("pointercancel", { pointerId: Number(await canvas.getAttribute("data-test-pointer-id")), pointerType: "mouse" });
  await page.mouse.up();
  await expect(page.getByRole("button", { name: "PNG", exact: true })).toBeDisabled();
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.getContext("2d")!.getImageData(225, 150, 1, 1).data[3])).toBe(0);
});
