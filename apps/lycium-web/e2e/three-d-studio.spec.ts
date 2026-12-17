import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.use({ launchOptions: { args: ["--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--ignore-gpu-blocklist"] } });

test("the shared 3D viewport serves an independent scene consumer",async({page},testInfo)=>{
  test.setTimeout(90_000);
  test.skip(testInfo.project.name!=="chromium","The independent shared-viewport fixture uses desktop Chromium WebGL.");
  test.skip(process.env.LYCIUM_E2E_PRODUCTION === "1", "The development-only fixture is not served in production.");
  const pageErrors:string[]=[];page.on("pageerror",error=>pageErrors.push(error.message));
  await page.goto("/Lycium/dev/three-d-framework",{waitUntil:"domcontentloaded"});
  await expect(page.getByText("Independent scientific visualization consumer")).toBeVisible();
  await expect(page.locator('canvas[aria-label="Independent scientific visualization viewport"]')).toBeVisible({timeout:30_000});
  await page.getByRole("button",{name:"Top view"}).click();
  await page.getByRole("button",{name:"Frame scene"}).click();
  expect(pageErrors).toEqual([]);
});

test("3D Studio creates, edits, saves, and imports real scene geometry", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  test.skip(testInfo.project.name !== "chromium", "The full modeling and GLB round-trip runs once on desktop Chromium.");
  const pageErrors: string[] = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/Lycium/utilities/3d-studio", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-testid=three-d-workspace]")).toBeVisible({timeout:30_000});
  await expect(page.locator(".lycium-3d-viewport-tools")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".lycium-3d-webgl-error")).toHaveCount(0);
  await expect(page.locator(".lycium-3d-canvas")).toBeVisible();
  const toolbarHasOverlaps = await page.locator(".lycium-3d-toolbar > *").evaluateAll(elements => {
    const boxes = elements.filter(element => element.getClientRects().length).map(element => element.getBoundingClientRect());
    return boxes.some((box,index) => boxes.slice(index+1).some(other => box.left < other.right-1 && box.right > other.left+1 && box.top < other.bottom-1 && box.bottom > other.top+1));
  });
  expect(toolbarHasOverlaps).toBe(false);
  expect(await page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("button", { name: "Open project menu" }).click();
  await page.getByRole("button", { name: "New blank scene" }).click();
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("0 objects");
  await page.getByRole("button", { name: /Add object/ }).click();
  await page.getByRole("button", { name: "Cube", exact: true }).click();
  await expect(page.locator(".lycium-3d-tree-select").filter({ hasText: "Box" })).toBeVisible();
  await page.getByRole("button", { name: /Add object/ }).click();
  await page.getByRole("button", { name: "Sphere", exact: true }).click();
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("2 objects");

  await page.getByRole("button", { name: "Move selected object up" }).click();
  expect(await page.locator(".lycium-3d-tree-select").allTextContents()).toEqual(["Sphere","Box"]);

  await page.getByRole("button", { name: "Box", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Position X" }).fill("1.25");
  await expect(page.getByRole("spinbutton", { name: "Position X" })).toHaveValue("1.25");
  await page.getByLabel("Material base color").fill("#d95945");
  await expect(page.getByLabel("Material base color")).toHaveValue("#d95945");
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByLabel("Material base color")).toHaveValue("#4f8fd9");
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.getByLabel("Material base color")).toHaveValue("#d95945");

  await page.getByRole("button", { name: "Sphere", exact: true }).click({ modifiers: ["ControlOrMeta"] });
  await page.locator(".lycium-3d-left-tools").getByRole("button", { name: "Group selection" }).click();
  await expect(page.locator(".lycium-3d-tree-select").filter({ hasText: "Group" })).toBeVisible();
  await page.getByRole("button", { name: "Collapse Group" }).click();
  await expect(page.locator(".lycium-3d-tree-select").filter({ hasText: "Sphere" })).toHaveCount(0);
  await page.getByRole("button", { name: "Expand Group" }).click();
  await expect(page.locator(".lycium-3d-tree-select").filter({ hasText: "Sphere" })).toBeVisible();
  await page.getByRole("button", { name: "Box", exact: true }).click();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator('.lycium-3d-toolbar-group[aria-label="Mesh selection mode"]').getByRole("button", { name: "F", exact: true }).click();
  await page.getByRole("button", { name: "Select", exact: true }).click();
  await page.getByRole("button", { name: "Frame selection" }).click();
  const canvas = page.locator(".lycium-3d-canvas");
  const viewport = await canvas.boundingBox();
  if (!viewport) throw new Error("The WebGL viewport did not receive a layout box.");
  await canvas.click({ position: { x: viewport.width / 2, y: viewport.height / 2 } });
  await expect(page.locator(".lycium-3d-edit-toolbar")).toContainText("face selected");
  await page.getByRole("button", { name: "Extrude faces" }).click();

  const [sceneDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Export/ }).click().then(() => page.getByRole("button", { name: "Lycium scene (.lyscene)" }).click()),
  ]);
  const scenePath = await sceneDownload.path();
  expect(scenePath).toBeTruthy();
  const scene = JSON.parse(await readFile(scenePath!, "utf8")) as { objects: Array<{ name: string; geometry?: { kind: string; faces?: unknown[] } }> };
  const extrudedBox = scene.objects.find(object => object.name === "Box");
  expect(extrudedBox?.geometry?.kind).toBe("mesh");
  expect(extrudedBox?.geometry?.faces).toHaveLength(10);

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Scene saved in this browser." })).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".lycium-3d-viewport-tools")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("3 objects");
  const originalViewY = await page.getByRole("spinbutton", { name: "Saved view position Y" }).inputValue();
  await page.getByRole("button", { name: "Choose viewport direction" }).click();
  await page.getByRole("button", { name: "Top", exact: true }).click();
  await expect.poll(() => page.getByRole("spinbutton", { name: "Saved view position Y" }).inputValue()).not.toBe(originalViewY);
  const topViewZ = await page.getByRole("spinbutton", { name: "Saved view position Z" }).inputValue();
  await page.getByRole("button", { name: "Top-front edge view" }).click();
  await expect.poll(() => page.getByRole("spinbutton", { name: "Saved view position Z" }).inputValue()).not.toBe(topViewZ);
  const savedViewY = await page.getByRole("spinbutton", { name: "Saved view position Y" }).inputValue();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Scene saved in this browser." })).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".lycium-3d-viewport-tools")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("spinbutton", { name: "Saved view position Y" })).toHaveValue(savedViewY);

  const [glbDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Export/ }).click().then(() => page.getByRole("button", { name: "GLB scene" }).click()),
  ]);
  const glbPath = await glbDownload.path();
  expect(glbPath).toBeTruthy();
  const glb = await readFile(glbPath!);
  expect(glb.length).toBeGreaterThan(100);
  expect(glb.subarray(0, 4).toString("ascii")).toBe("glTF");
  await page.getByRole("button", { name: "Open project menu" }).click();
  await page.getByRole("button", { name: "Import 3D file" }).click();
  await page.locator('input[type="file"][accept*=".glb"]').setInputFiles({
    name: glbDownload.suggestedFilename(),
    mimeType: "model/gltf-binary",
    buffer: glb,
  });
  await expect(page.getByRole("status").filter({ hasText: "Imported" })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("4 objects");
  await expect(page.locator(".lycium-3d-tree-select").filter({ hasText: "Box" })).toBeVisible();
  await expect(page.locator(".lycium-3d-webgl-error")).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});

test("3D Studio fills mobile workspace and can open its scene sidebar", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  test.skip(testInfo.project.name !== "mobile-chrome", "Run the responsive viewport check once on mobile Chromium.");
  await page.goto("/Lycium/utilities/3d-studio", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-testid=three-d-workspace]")).toBeVisible({timeout:30_000});
  await expect(page.locator(".lycium-3d-viewport-tools")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Open scene sidebar" })).toBeVisible();
  expect(await page.locator("body").evaluate(node => node.scrollWidth <= window.innerWidth)).toBe(true);
  const canvas = await page.locator(".lycium-3d-canvas").boundingBox();
  expect(canvas?.width).toBeGreaterThan(200);
  await page.getByRole("button", { name: "Open scene sidebar" }).click();
  await expect(page.getByRole("tree", { name: "Scene objects" })).toBeVisible();
  await page.getByRole("button", { name: "Collapse scene sidebar" }).click();
});

test("3D Studio colors and controls follow the dark theme", async ({ page }, testInfo) => {
  test.setTimeout(90_000);
  test.skip(testInfo.project.name !== "chromium", "Run theme rendering check once on desktop Chromium.");
  await page.addInitScript(() => localStorage.setItem("lycium-theme-mode", "dark"));
  await page.goto("/Lycium/utilities/3d-studio", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-testid=three-d-workspace]")).toBeVisible();
  await expect(page.locator(".lycium-3d-viewport-tools")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.locator(".lycium-3d-right-sidebar").evaluate(node => getComputedStyle(node).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});
