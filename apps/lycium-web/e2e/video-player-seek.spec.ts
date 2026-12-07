import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

test("applies bounded host seeks to the existing native video element", async ({ page }) => {
  await page.addInitScript(() => {
    let time = 0;
    Object.defineProperty(HTMLMediaElement.prototype, "currentTime", { configurable: true, get: () => time, set: value => { time = Number(value); } });
    Object.defineProperty(HTMLMediaElement.prototype, "readyState", { configurable: true, get: () => 1 });
    Object.defineProperty(HTMLMediaElement.prototype, "duration", { configurable: true, get: () => 120 });
    const completed: unknown[] = [];
    window.addEventListener("message", event => { if (event.data?.type === "completed") completed.push(event.data); });
    Object.defineProperty(window, "__videoCompletions", { value: completed });
  });
  await page.goto("/Lycium/embed/video-player");
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.title = "Video seek test";
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== location.origin || event.data?.type !== "ready") return;
      window.removeEventListener("message", onMessage);
      frame.contentWindow?.postMessage({ protocol: 1, type: "initialize", applicationId: "video-player", config: { videoReference: { url: "https://media.example.test/lesson.mp4", title: "Seek fixture", mode: "full" } }, permissions: { allowInteraction: false, allowAssistance: false }, theme: "light" }, location.origin);
    };
    window.addEventListener("message", onMessage);
    frame.src = location.href;
    document.body.append(frame);
    (window as Window & { __videoFrame?: HTMLIFrameElement }).__videoFrame = frame;
  });
  const player = page.frameLocator('iframe[title="Video seek test"]');
  const video = player.locator("video");
  await expect(video).toBeVisible();
  await video.evaluate(node => node.dispatchEvent(new Event("loadedmetadata")));
  await page.evaluate(() => (window as Window & { __videoFrame?: HTMLIFrameElement }).__videoFrame?.contentWindow?.postMessage({ protocol: 1, type: "seek-video", applicationId: "video-player", seconds: 42 }, location.origin));
  await expect.poll(() => video.evaluate(node => node.currentTime)).toBe(42);
  await page.evaluate(() => (window as Window & { __videoFrame?: HTMLIFrameElement }).__videoFrame?.contentWindow?.postMessage({ protocol: 1, type: "seek-video", applicationId: "video-player", seconds: 120 }, location.origin));
  await expect.poll(() => video.evaluate(node => node.currentTime)).toBe(120);
  await video.evaluate(node => node.dispatchEvent(new Event("seeked")));
  await expect.poll(() => page.evaluate(() => (window as Window & { __videoCompletions: unknown[] }).__videoCompletions.length)).toBe(0);
  await video.evaluate(node => node.dispatchEvent(new Event("ended")));
  await expect.poll(() => page.evaluate(() => (window as Window & { __videoCompletions: unknown[] }).__videoCompletions.length)).toBe(1);
});


test("plays the generated test clip with its WebVTT captions and native media controls", async ({ page }) => {
  const videoBytes = await readFile(resolve(process.cwd(), "../../docs/course-production/fixtures/course-video-test-pattern.webm"));
  const captionText = await readFile(resolve(process.cwd(), "../../docs/course-production/fixtures/course-video-test-captions.vtt"), "utf8");
  await page.route("https://media.example.test/**", async route => {
    if (new URL(route.request().url()).pathname.endsWith(".vtt")) {
      await route.fulfill({ status: 200, body: captionText, contentType: "text/vtt; charset=utf-8", headers: { "access-control-allow-origin": "*" } });
      return;
    }
    await route.fulfill({ status: 200, body: videoBytes, contentType: "video/webm", headers: { "access-control-allow-origin": "*", "accept-ranges": "bytes" } });
  });
  await page.goto("/Lycium/embed/video-player");
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.title = "Native video fixture";
    const initialize = (event: MessageEvent) => {
      if (event.source !== frame.contentWindow || event.origin !== location.origin || event.data?.type !== "ready") return;
      window.removeEventListener("message", initialize);
      frame.contentWindow?.postMessage({ protocol: 1, type: "initialize", applicationId: "video-player", config: { videoReference: { url: "https://media.example.test/course-video-test-pattern.webm", title: "Original fixture", mode: "full", captionTracks: [{ src: "https://media.example.test/course-video-test-captions.vtt", label: "English", language: "en", default: true }] } }, permissions: { allowInteraction: false, allowAssistance: false }, theme: "light" }, location.origin);
    };
    window.addEventListener("message", initialize);
    frame.src = location.href; document.body.append(frame);
  });
  const video = page.frameLocator('iframe[title="Native video fixture"]').locator("video[aria-label=\"Original fixture\"]");
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).readyState)).toBeGreaterThan(0);
  expect(await video.evaluate(node => (node as HTMLVideoElement).controls)).toBe(true);
  await expect.poll(() => video.evaluate(node => {
    const media = node as HTMLVideoElement;
    const track = media.textTracks[0];
    if (!track) return "";
    track.mode = "showing";
    return track.cues?.[0]?.text ?? "";
  })).toContain("generated Lycium test video");
  await video.evaluate(async node => { const media = node as HTMLVideoElement; media.playbackRate = 1.5; media.volume = 0.35; await media.play(); });
  expect(await video.evaluate(node => (node as HTMLVideoElement).playbackRate)).toBe(1.5);
  expect(await video.evaluate(node => (node as HTMLVideoElement).volume)).toBeCloseTo(0.35, 2);
  await expect.poll(() => video.evaluate(node => (node as HTMLVideoElement).currentTime)).toBeGreaterThan(0.2);
});
