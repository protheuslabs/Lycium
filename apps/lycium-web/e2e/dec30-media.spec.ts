import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("Batch Renamer blocks nonportable names and oversize ZIP before export", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/batch-renamer");
  const files = page.getByLabel("Select files to rename");
  await files.setInputFiles({name:"notes.txt",mimeType:"text/plain",buffer:Buffer.from("notes")});
  await page.getByLabel("Add sequence numbers").uncheck();
  await page.getByLabel("Prefix", {exact:true}).fill("bad?");
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("Windows");
  await expect(page.getByRole("button",{name:"Download renamed ZIP"})).toBeDisabled();
  await page.getByLabel("Prefix", {exact:true}).fill("");
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(65 * 1024 * 1024)], "large.bin"));
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Select files to rename"]')!;
    input.files = transfer.files; input.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("64 MiB");
  await expect(page.getByRole("button",{name:"Download renamed ZIP"})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Save",exact:true})).toHaveCount(2);
  await page.getByRole("button",{name:"Remove large.bin"}).click();
  await expect(page.getByRole("button",{name:"Download renamed ZIP"})).toBeEnabled();
});

test("Image Converter rejects animated containers and oversized files", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-converter");
  const file = page.getByLabel("Select image");
  const animated = Buffer.alloc(20);
  Buffer.from([137,80,78,71,13,10,26,10]).copy(animated);
  animated.write("acTL",12,"ascii");
  await file.setInputFiles({name:"animated.png",mimeType:"image/png",buffer:animated});
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("Animated PNG");
  await page.evaluate(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(21 * 1024 * 1024)],"large.png",{type:"image/png"}));
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Select image"]')!;
    input.files = transfer.files; input.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("20 MiB");
  await expect(page.getByRole("button",{name:"Convert & Download"})).toHaveCount(0);
});

test("SVG Optimizer protects later edits and bounds pasted source", async ({ page }) => {
  await page.addInitScript(() => {
    const original = File.prototype.text;
    File.prototype.text = function() {
      if (this.name !== "delayed.svg") return original.call(this);
      return new Promise(resolve => { (window as unknown as {finishSvg: (value:string)=>void}).finishSvg = resolve; });
    };
  });
  await openUtility(page, "/Lycium/utilities/svg-optimizer");
  await page.locator('input[type="file"]').setInputFiles({name:"delayed.svg",mimeType:"image/svg+xml",buffer:Buffer.from("delayed")});
  const original = page.getByLabel("Original SVG");
  const output = page.getByLabel("Optimized SVG");
  const newer = '<svg xmlns="http://www.w3.org/2000/svg"><title>Newer edit</title></svg>';
  await original.fill(newer);
  await page.evaluate(() => (window as unknown as {finishSvg:(value:string)=>void}).finishSvg('<svg xmlns="http://www.w3.org/2000/svg"><title>Late import</title></svg>'));
  await expect(output).toHaveValue(/Newer edit/);
  await expect(original).toHaveValue(newer);
  await original.fill(newer + " ".repeat(1024 * 1024));
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("1 MiB");
  await expect(page.getByRole("button",{name:"Download",exact:true})).toBeDisabled();
});

test("QR Scanner rejects overly large decoded images before native detection", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window,"BarcodeDetector",{value:class { detect(){ throw new Error("Detector must not run"); } }});
    Object.defineProperty(window,"createImageBitmap",{value:async ()=>({width:9000,height:9000,close(){}})});
  });
  await openUtility(page, "/Lycium/utilities/qr-scanner");
  await page.locator('input[type="file"]').setInputFiles({name:"large.png",mimeType:"image/png",buffer:Buffer.from("fixture")});
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("32 megapixels");
  await expect(page.getByText("Detector must not run")).toHaveCount(0);
});

test("Image Metadata gives hidden-extension clean export a usable fallback filename", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/image-metadata");
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas"); canvas.width = canvas.height = 2;
    const blob = await new Promise<Blob>(resolve=>canvas.toBlob(value=>resolve(value!),"image/png"));
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob],".png",{type:"image/png"}));
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Select image"]')!;
    input.files = transfer.files; input.dispatchEvent(new Event("change",{bubbles:true}));
  });
  await expect(page.getByText("2 × 2 px")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button",{name:"Download cleaned image"}).click();
  expect((await download).suggestedFilename()).toBe("image-clean.png");
});
