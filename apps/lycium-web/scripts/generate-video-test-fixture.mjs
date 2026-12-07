import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const fixtureDirectory = fileURLToPath(new URL("../../docs/course-production/fixtures/", import.meta.url));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const base64 = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable.");
    const stream = canvas.captureStream(12);
    const mimeType = ["video/webm;codecs=vp8", "video/webm"].find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error("This browser cannot encode WebM fixtures.");
    const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 160_000 });
    const chunks = [];
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise(resolve => { recorder.onstop = resolve; });
    recorder.start();
    const begin = performance.now();
    while (performance.now() - begin < 1_800) {
      const seconds = (performance.now() - begin) / 1_000;
      context.fillStyle = "#10243c";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#38bdf8";
      context.beginPath();
      context.arc(40 + (seconds % 1.8) / 1.8 * 240, 90, 22, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = "#ffffff";
      context.font = "bold 18px sans-serif";
      context.fillText("LYCIUM VIDEO FIXTURE", 20, 35);
      await new Promise(resolve => setTimeout(resolve, 45));
    }
    recorder.stop();
    await stopped;
    stream.getTracks().forEach(track => track.stop());
    const bytes = new Uint8Array(await new Blob(chunks, { type: mimeType }).arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  });
  await mkdir(fixtureDirectory, { recursive: true });
  await writeFile(join(fixtureDirectory, "course-video-test-pattern.webm"), Buffer.from(base64, "base64"));
  await writeFile(join(fixtureDirectory, "course-video-test-captions.vtt"), [
    "WEBVTT",
    "",
    "00:00:00.000 --> 00:00:01.700",
    "A generated Lycium test video demonstrates native video and caption playback.",
    "",
  ].join("\n"));
  console.log("Generated the original video and caption fixtures.");
} finally {
  await browser.close();
}
