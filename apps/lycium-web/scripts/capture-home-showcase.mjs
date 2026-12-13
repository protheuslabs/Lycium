import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const origin = (process.env.LYCIUM_HOME_CAPTURE_ORIGIN ?? "http://localhost:5001/Lycium").replace(/\/$/u, "");
const publicDir = path.resolve("public");
const outputDir = path.join(publicDir, "home-showcase");
const manifestPath = path.resolve("src/components/LearnerPages/homeShowcaseAssets.json");

const applications = [
  {
    id: "orvane",
    name: "Orvane",
    category: "Mathematics",
    alt: "Orvane plotting a quadratic and a trigonometric function on a coordinate grid.",
    route: "/tools/graph?standalone=1",
  },
  {
    id: "pomodoro",
    name: "Pomodoro",
    category: "Focus",
    alt: "Pomodoro focus timer showing a 25-minute session.",
    route: "/utilities/pomodoro-timer?standalone=1",
  },
  {
    id: "molecule",
    name: "Molecule Studio",
    category: "Chemistry",
    alt: "Molecule Studio showing a water molecule and its molecular details.",
    route: "/tools/molecule?standalone=1",
    selectWater: true,
  },
];

async function selectWaterMolecule(page) {
  const example = page.getByRole("combobox", { name: /example/i });
  if (await example.count()) {
    const tagName = await example.evaluate((element) => element.tagName.toLowerCase());
    if (tagName === "select") {
      await example.selectOption({ label: "Water" });
    } else {
      await example.click();
      await page.getByText("Water", { exact: true }).last().click();
    }
  } else {
    throw new Error("Molecule Studio's Example picker was not found for the homepage capture.");
  }
  await page.waitForFunction(
    () => /18[.,]015/u.test(document.querySelector("#main-content")?.innerText ?? ""),
    null,
    { timeout: 15000 },
  );
}

async function toWebp(page, png, maxWidth) {
  return page.evaluate(async ({ base64, targetWidth }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const scale = Math.min(1, targetWidth / image.naturalWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D context is unavailable.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!blob) throw new Error("Browser could not encode the showcase image as WebP.");
    const dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (typeof dataUrl !== "string") throw new Error("Could not read the encoded showcase image.");
    return {
      width: canvas.width,
      height: canvas.height,
      bytes: blob.size,
      base64: dataUrl.slice(dataUrl.indexOf(",") + 1),
    };
  }, { base64: png.toString("base64"), targetWidth: maxWidth });
}

await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: "light",
});
await context.addInitScript(() => localStorage.setItem("lycium-theme-mode", "light"));

const captures = {};
try {
  for (const app of applications) {
    const page = await context.newPage();
    const response = await page.goto(`${origin}${app.route}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    if (!response?.ok()) throw new Error(`${app.name} capture route returned ${response?.status() ?? "no response"}: ${app.route}`);
    await page.locator("#main-content").waitFor({ state: "visible", timeout: 30000 });
    if (app.selectWater) {
      await page.waitForTimeout(1400);
      await selectWaterMolecule(page);
    }
    await page.evaluate(() => document.fonts?.ready);
    await page.waitForTimeout(450);

    const captureTarget = page.locator("#main-content");
    const png = await captureTarget.screenshot({ type: "png", animations: "disabled" });
    const variants = {};
    for (const [size, maxWidth] of [["small", 640], ["large", 1200]]) {
      const encoded = await toWebp(page, png, maxWidth);
      const file = `home-showcase/${app.id}-${size}.webp`;
      await writeFile(path.join(publicDir, file), Buffer.from(encoded.base64, "base64"));
      variants[size] = {
        file,
        width: encoded.width,
        height: encoded.height,
        bytes: encoded.bytes,
      };
    }
    captures[app.id] = { name: app.name, category: app.category, alt: app.alt, route: app.route, ...variants };
    console.log(`${app.name}: ${variants.large.width}x${variants.large.height}, ${(variants.large.bytes / 1024).toFixed(1)} KB WebP`);
    await page.close();
  }
} finally {
  await browser.close();
}

await writeFile(manifestPath, `${JSON.stringify({ generatedAt: new Date().toISOString(), captures }, null, 2)}\n`);
console.log(`Wrote ${manifestPath}`);
