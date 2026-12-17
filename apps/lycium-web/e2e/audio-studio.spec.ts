import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

function makeSineWav(sampleRate = 8_000, seconds = 2): Buffer {
  const frameCount = sampleRate * seconds;
  const buffer = Buffer.alloc(44 + frameCount * 2);
  buffer.write("RIFF", 0); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write("WAVE", 8);
  buffer.write("fmt ", 12); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24); buffer.writeUInt32LE(sampleRate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36); buffer.writeUInt32LE(frameCount * 2, 40);
  for (let frame = 0; frame < frameCount; frame += 1) buffer.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 440 * frame / sampleRate) * 13_000), 44 + frame * 2);
  return buffer;
}

test("Audio Studio imports, previews, crops, persists, and exports edited PCM audio", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/Lycium/utilities/audio-editor", { waitUntil: "commit" });
  const workspace = page.locator(".audio-studio");
  await expect(workspace).toBeVisible({ timeout: 60_000 });
  await expect(workspace).toHaveAttribute("aria-busy", "false");
  expect(await page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);

  await page.locator('input[type="file"][accept*=".wav"]').setInputFiles({ name: "440 Hz sine.wav", mimeType: "audio/wav", buffer: makeSineWav() });
  await expect(page.getByText("440 Hz sine.wav", { exact: true }).first()).toBeVisible();
  await expect(page.locator(".audio-studio-clip")).toHaveCount(1);
  await expect(page.locator(".audio-studio-waveform")).toBeVisible();

  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.waitForTimeout(180);
  await page.getByRole("button", { name: "Pause", exact: true }).click();

  const timeline = page.locator(".audio-studio-timeline-scroll");
  const timelineRect = await timeline.boundingBox();
  const canvasRect = await page.locator(".audio-studio-timeline-canvas").boundingBox();
  expect(timelineRect).not.toBeNull();
  expect(canvasRect).not.toBeNull();
  const selectionY = timelineRect!.y + 14;
  await page.mouse.move(canvasRect!.x + 184 + 0.25 * 90, selectionY);
  await page.mouse.down();
  await page.mouse.move(canvasRect!.x + 184 + 1.25 * 90, selectionY, { steps: 8 });
  await page.mouse.up();
  const crop = page.getByRole("button", { name: "Crop to selection" });
  await expect(crop).toBeEnabled();
  await crop.click();
  await expect(page.locator(".audio-studio-time-display")).toContainText("/ 0:01.0");

  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".audio-studio-time-display")).toContainText("/ 0:02.0");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator(".audio-studio-time-display")).toContainText("/ 0:01.0");
  await expect(page.getByText("Saved locally")).toBeVisible({ timeout: 10_000 });

  const persisted = await page.evaluate(() => new Promise<{ projects: Array<{ assets: unknown[]; clips: unknown[] }>; assets: unknown[] }>((resolve, reject) => {
    const request = indexedDB.open("lycium-audio-studio");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const transaction = request.result.transaction(["projects", "assets"], "readonly");
      const projects = transaction.objectStore("projects").getAll();
      const assets = transaction.objectStore("assets").getAll();
      transaction.oncomplete = () => { request.result.close(); resolve({ projects: projects.result, assets: assets.result }); };
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  expect(persisted.projects).toHaveLength(1);
  expect(persisted.projects[0]?.assets).toHaveLength(1);
  expect(persisted.projects[0]?.clips).toHaveLength(1);
  expect(persisted.assets).toHaveLength(1);

  await page.reload();
  await expect(workspace).toHaveAttribute("aria-busy", "false");
  await expect(page.locator(".audio-studio-clip")).toHaveCount(1);
  await expect(page.getByText("440 Hz sine.wav", { exact: true }).first()).toBeVisible();
  await expect(page.locator(".audio-studio-time-display")).toContainText("/ 0:01.0");
  await expect(page.getByText("Saved locally")).toBeVisible({ timeout: 10_000 });
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByLabel("Clip properties and export").getByRole("button", { name: "Export WAV", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.wav$/);
  const path = await download.path();
  expect(path).toBeTruthy();
  const exported = await readFile(path!);
  expect(exported.toString("ascii", 0, 4)).toBe("RIFF");
  expect(exported.toString("ascii", 8, 12)).toBe("WAVE");
  expect(exported.readUInt16LE(22)).toBe(2);
  expect(exported.readUInt32LE(24)).toBe(48_000);
  expect(exported.readUInt32LE(40) / (2 * 2 * 48_000)).toBeCloseTo(1, 4);
  expect(Math.abs(exported.readInt16LE(44 + 100 * 4))).toBeGreaterThan(500);
  await page.screenshot({ path: testInfo.outputPath(`audio-studio-${testInfo.project.name}.png`), fullPage: false });
  if (testInfo.project.name === "mobile-chrome") expect(await page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);
  expect(pageErrors).toEqual([]);
});

test("Audio Studio records microphone input into an editable clip", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium-audio-capture", "Requires Chromium's deterministic fake microphone device.");
  test.setTimeout(60_000);
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/Lycium/utilities/audio-editor", { waitUntil: "commit" });
  const workspace = page.locator(".audio-studio");
  await expect(workspace).toBeVisible({ timeout: 60_000 });
  await expect(workspace).toHaveAttribute("aria-busy", "false");
  await page.getByRole("button", { name: "Record from microphone" }).click();
  await expect(page.getByRole("button", { name: "Stop recording" })).toBeVisible();
  await page.waitForTimeout(1_200);
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(page.locator(".audio-studio-clip")).toHaveCount(1, { timeout: 15_000 });
  const captureError = await page.getByRole("alert").textContent().catch(() => "");
  expect(captureError?.trim() ?? "", `Microphone capture reported: ${captureError}`).toBe("");
  await expect(page.getByText(/Recording .*\.(webm|m4a)$/).first()).toBeVisible();
  await expect(page.getByText("Saved locally")).toBeVisible({ timeout: 10_000 });
  expect(pageErrors).toEqual([]);
});

test("Audio Studio applies and persists stationary noise reduction", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/Lycium/utilities/audio-editor");
  await expect(page.locator(".audio-studio")).toHaveAttribute("aria-busy", "false", { timeout: 30_000 });
  await page.locator('input[type="file"][accept*=".wav"]').setInputFiles({ name: "noise.wav", mimeType: "audio/wav", buffer: makeSineWav() });
  await expect(page.locator(".audio-studio-clip")).toHaveCount(1);
  await page.getByLabel("Reduce stationary noise").check();
  await page.getByLabel("Include noise reduction").check();
  await page.getByRole("button", { name: "Analyze playhead" }).click();
  await expect(page.getByRole("img", { name: "Frequency magnitude in decibels" })).toBeVisible();
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByText("Saved locally")).toBeVisible({ timeout: 10_000 });
  await page.reload();
  await page.locator(".audio-studio-clip").click();
  await expect(page.getByLabel("Reduce stationary noise")).toBeChecked();
});
