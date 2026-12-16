import { expect, test } from "@playwright/test";

test("Screen Recorder reports microphone denial, times capture, and clears its preview", async ({ page }) => {
  await page.addInitScript(`
    class FakeTrack extends EventTarget {
      constructor(kind) { super(); this.kind = kind; this.readyState = "live"; }
      stop() { this.readyState = "ended"; this.dispatchEvent(new Event("ended")); }
    }
    class FakeStream {
      constructor(tracks = []) { this.tracks = tracks; }
      getTracks() { return this.tracks; }
      getVideoTracks() { return this.tracks.filter(track => track.kind === "video"); }
      getAudioTracks() { return this.tracks.filter(track => track.kind === "audio"); }
    }
    class FakeRecorder {
      constructor() { this.state = "inactive"; this.ondataavailable = null; this.onstop = null; }
      start() { this.state = "recording"; setTimeout(() => this.ondataavailable?.({ data: new Blob(["webm fixture"], { type: "video/webm" }) }), 0); }
      stop() { if (this.state === "inactive") return; this.state = "inactive"; this.onstop?.(); }
    }
    Object.defineProperty(window, "MediaStream", { configurable: true, value: FakeStream });
    Object.defineProperty(window, "MediaRecorder", { configurable: true, value: FakeRecorder });
    Object.defineProperty(navigator.mediaDevices, "getDisplayMedia", { configurable: true, value: async () => new FakeStream([new FakeTrack("video"), new FakeTrack("audio")]) });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => { throw new DOMException("Permission denied", "NotAllowedError"); } });
  `);
  await page.goto("/Lycium/utilities/screen-recorder");
  await page.getByRole("button", { name: "Start Recording" }).click();
  await expect(page.getByText("Microphone permission was denied; recording continues without microphone audio.")).toBeVisible();
  const timer = page.locator(".screen-recorder-live-status time");
  await expect(timer).toBeVisible();
  await expect(timer).not.toHaveText("00:00:00");
  await page.getByRole("button", { name: "Stop Recording" }).click();
  await expect(page.locator("video")).toBeVisible();
  await expect(page.getByText(/Microphone permission was denied/)).toBeVisible();
  await page.getByRole("button", { name: "Clear recording" }).click();
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Local recording cleared.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
});
