import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { openUtility } from "./fixtures/openUtility";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=", "base64");
test("image PDF preserves supported uploads and clears finished pages", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-to-pdf");
  const workspace = page.locator(".utility-page-workspace");
  await workspace.locator('input[type=file]').setInputFiles([
    { name: "good.png", mimeType: "image/png", buffer: png },
    { name: "other.txt", mimeType: "text/plain", buffer: Buffer.from("not an image") },
  ]);
  await expect(workspace.getByText("Skipped 1 unsupported file(s).", { exact: false })).toBeVisible();
  await expect(workspace.getByText("1. good.png")).toBeVisible();
  await workspace.getByRole("button", { name: "Create PDF" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), workspace.getByRole("link", { name: "Download PDF" }).click()]);
  expect((await PDFDocument.load(await readFile((await download.path())!))).getPageCount()).toBe(1);
  await workspace.getByRole("button", { name: "Clear pages" }).click();
  await expect(workspace.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
  await expect(workspace.getByRole("button", { name: "Create PDF" })).toHaveCount(0);
});

test("file converter scales proportionally and invalidates previous download", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/file-converter");
  const workspace = page.locator(".utility-page-workspace");
  const data = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 800; c.height = 400;
    c.getContext("2d")!.fillRect(0, 0, 800, 400);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  await workspace.locator('input[type=file]').setInputFiles({ name: "large.png", mimeType: "image/png", buffer: Buffer.from(data, "base64") });
  await workspace.getByLabel("Maximum image edge").selectOption("640");
  await workspace.getByRole("button", { name: "Convert image" }).click();
  await expect(workspace.getByRole("status")).toHaveText("640 × 320 px");
  const [download] = await Promise.all([page.waitForEvent("download"), workspace.getByRole("link", { name: /Download/ }).click()]);
  const bytes = await readFile((await download.path())!);
  expect(bytes.readUInt32BE(16)).toBe(640);
  expect(bytes.readUInt32BE(20)).toBe(320);
  await workspace.getByLabel("Maximum image edge").selectOption("original");
  await expect(workspace.getByRole("link", { name: /Download/ })).toHaveCount(0);
});

test("OCR allows cancel before worker starts then preserves manual correction for named export", async ({ page }) => {
  await page.route("**/ocr-runtime/worker.min.js", async route => { await new Promise(r => setTimeout(r, 1800)); await route.abort().catch(() => undefined); });
  await openUtility(page, "/Lycium/utilities/ocr-scanner");
  const workspace = page.locator(".utility-page-workspace");
  await workspace.locator('input[type=file]').setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: png });
  await expect(workspace.getByLabel("Extracted text")).toBeDisabled();
  await workspace.getByRole("button", { name: "Cancel scan" }).click();
  await expect(workspace.getByRole("status")).toContainText("Scan canceled");
  await workspace.getByLabel("Extracted text").fill("corrected text");
  const [download] = await Promise.all([page.waitForEvent("download"), workspace.getByRole("button", { name: "Download" }).click()]);
  expect(download.suggestedFilename()).toBe("photo.txt");
  expect(await readFile((await download.path())!, "utf8")).toBe("corrected text");
});

test("transcription cancellation during decoding reports cancellation not success", async ({ page }) => {
  await page.addInitScript(() => {
    AudioContext.prototype.decodeAudioData = async function() {
      await new Promise(r => setTimeout(r, 1500));
      return this.createBuffer(1, 160, 16000);
    };
  });
  await page.goto("/Lycium/tools/transcribe");
  await expect(page.getByRole("button", { name: "Record voice note" })).toBeVisible();
  await page.locator('input[type=file][accept="audio/*"]').setInputFiles({ name: "clip.wav", mimeType: "audio/wav", buffer: Buffer.from("mock decode input") });
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByText("Transcription canceled. Completed segments retained.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Record voice note" })).toBeEnabled();
});

test("Audio Studio disables split at clip boundary and clears paste on project switch", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/audio-editor");
  const workspace = page.locator(".audio-studio");
  await expect(workspace).toHaveAttribute("aria-busy", "false");
  const wav = Buffer.alloc(44 + 16000);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write("data", 36); wav.writeUInt32LE(16000, 40);
  await workspace.locator('input[type=file][accept*=".wav"]').setInputFiles({ name: "silence.wav", mimeType: "audio/wav", buffer: wav });
  await expect(workspace.locator(".audio-studio-clip")).toHaveCount(1);
  await expect(workspace.getByRole("button", { name: "Split", exact: true })).toBeDisabled();
  await workspace.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(workspace.getByRole("button", { name: "Paste", exact: true })).toBeEnabled();
  await workspace.getByRole("button", { name: "New project" }).click();
  await expect(workspace.locator(".audio-studio-clip")).toHaveCount(0);
  await expect(workspace.getByRole("button", { name: "Paste", exact: true })).toBeDisabled();
});

test("transcription microphone permission locks competing actions and recovers on denial", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
      await new Promise(r => setTimeout(r, 1500));
      throw new Error("Synthetic permission denial");
    } });
  });
  await page.goto("/Lycium/tools/transcribe");
  const mic = page.getByRole("button", { name: "Record voice note" });
  await mic.click();
  await expect(page.getByRole("button", { name: "Requesting microphone…" })).toBeDisabled();
  await expect(page.locator('input[type=file][accept="audio/*"]')).toBeDisabled();
  await expect(page.getByText("Synthetic permission denial")).toBeVisible();
  await expect(mic).toBeEnabled();
});
