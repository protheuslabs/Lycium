import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("CSV converter preserves latest edit and uses uploaded source filename for download", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/csv-json-converter");
  await page.evaluate(() => {
    const read = File.prototype.text;
    File.prototype.text = function () {
      if (this.name === "slow.csv") return new Promise(resolve => { (window as unknown as { finishRead: () => void }).finishRead = () => resolve("name\nOld"); });
      return read.call(this);
    };
  });
  const choose = page.getByLabel("Choose CSV or JSON file");
  await choose.setInputFiles({name:"slow.csv",mimeType:"text/csv",buffer:Buffer.from("name\nOld")});
  const input = page.getByLabel("CSV input", {exact:true});
  await input.fill("name\nNew");
  await page.evaluate(() => (window as unknown as { finishRead: () => void }).finishRead());
  await expect(input).toHaveValue("name\nNew");
  await choose.setInputFiles({name:"grades.csv",mimeType:"text/csv",buffer:Buffer.from("name\nAda")});
  await expect(input).toHaveValue("name\nAda");
  const download = page.waitForEvent("download");
  await page.getByRole("button",{name:"Download JSON"}).click();
  const result = await download;
  expect(result.suggestedFilename()).toBe("grades.json");
  expect(JSON.parse(await readFile(await result.path(),"utf8"))).toEqual([{name:"Ada"}]);
});

test("QR scanner accepts pasted image and cancels stale native detection", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window,"BarcodeDetector",{ configurable:true, value:class { detect() {
      return new Promise(resolve=>{(window as unknown as {finishQr: () => void}).finishQr = () => resolve([{rawValue:"sample QR text"}]);});
    }}});
  });
  await openUtility(page,"/Lycium/utilities/qr-scanner");
  async function paste() {
    await page.evaluate(async () => {
      const canvas=document.createElement("canvas"); canvas.width=2; canvas.height=2;
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("No PNG"))));
      const data=new DataTransfer(); data.items.add(new File([blob],"clipboard.png",{type:"image/png"}));
      document.querySelector(".qr-scanner input")?.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}));
    });
    await expect.poll(()=>page.evaluate(()=>typeof (window as unknown as {finishQr: () => void}).finishQr)).toBe("function");
  }
  await paste();
  await page.getByRole("button",{name:"Cancel scan"}).click();
  await page.evaluate(()=>{const w=window as unknown as {finishQr?:()=>void};w.finishQr?.();delete w.finishQr;});
  await expect(page.getByText("sample QR text")).toHaveCount(0);
  await paste();
  await page.evaluate(()=>{(window as unknown as {finishQr:()=>void}).finishQr();});
  await expect(page.getByText("sample QR text")).toBeVisible();
  await page.getByRole("button",{name:"Clear scan"}).click();
  await expect(page.getByText("sample QR text")).toHaveCount(0);
});

test("SVG favicon exports chosen size without stretching a wide image", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/svg-optimizer");
  await page.getByLabel("Original SVG").fill('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#ff0000"/></svg>');
  await expect(page.getByLabel("Optimized SVG")).toHaveValue(/200/);
  await page.getByLabel("PNG size").selectOption("32");
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:"32px PNG"}).click();
  const result=await download;
  expect(result.suggestedFilename()).toBe("favicon-32.png");
  const buffer=await readFile(await result.path());
  expect([buffer.readUInt32BE(16),buffer.readUInt32BE(20)]).toEqual([32,32]);
  const alpha=await page.evaluate(async data=>{
    const img=new Image();img.src="data:image/png;base64,"+data;await img.decode();
    const canvas=document.createElement("canvas");canvas.width=32;canvas.height=32;
    const ctx=canvas.getContext("2d")!;ctx.drawImage(img,0,0);
    return [ctx.getImageData(0,0,1,1).data[3],ctx.getImageData(16,16,1,1).data[3]];
  },buffer.toString("base64"));
  expect(alpha).toEqual([0,255]);
});

test("Image Metadata rejects APNG and won't relabel fallback PNG as WebP", async ({page})=>{
  await openUtility(page,"/Lycium/utilities/image-metadata");
  const select=page.getByLabel("Select image");
  const header=Buffer.from("89504e470d0a1a0a000000086163544c000000020000000000000000","hex");
  await select.setInputFiles({name:"animated.png",mimeType:"image/png",buffer:header});
  await expect(page.locator(".image-metadata-workspace").getByRole("alert")).toContainText("Animated PNG");
  await page.evaluate(async ()=>{
    const canvas=document.createElement("canvas");canvas.width=2;canvas.height=2;
    const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(new Error("No PNG"))));
    const data=new DataTransfer();data.items.add(new File([blob],"still.png",{type:"image/png"}));
    document.querySelector(".image-metadata-dropzone")?.dispatchEvent(new DragEvent("drop",{dataTransfer:data,bubbles:true,cancelable:true}));
  });
  await expect(page.getByText("still.png",{exact:true})).toBeVisible();
  await page.evaluate(()=>{
    const encode=HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob=function(callback,type,quality){return encode.call(this,callback,type==="image/webp"?"image/png":type,quality);};
  });
  await page.getByLabel("Clean export format").selectOption("webp");
  await page.getByRole("button",{name:"Download cleaned image"}).click();
  await expect(page.locator(".image-metadata-workspace").getByRole("alert")).toContainText("WEBP export is unsupported");
});

test("Signature Maker restores undone ink and exports transparent tight crop",async ({page})=>{
  await openUtility(page,"/Lycium/utilities/signature-maker");
  const canvas=page.getByLabel("Signature drawing area"); await canvas.scrollIntoViewIfNeeded();
  const bounds=await canvas.boundingBox(); if(!bounds) throw new Error("Missing signature canvas");
  await page.mouse.move(bounds.x+bounds.width*0.25,bounds.y+bounds.height*0.25); await page.mouse.down();
  await page.mouse.move(bounds.x+bounds.width*0.5,bounds.y+bounds.height*0.5,{steps:5}); await page.mouse.up();
  await page.getByRole("button",{name:"Undo",exact:true}).click();
  await expect(page.getByRole("button",{name:"PNG",exact:true})).toBeDisabled();
  await page.getByRole("button",{name:"Redo",exact:true}).click();
  await expect(page.getByRole("button",{name:"PNG",exact:true})).toBeEnabled();
  await page.getByLabel("Trim transparent margins on export").check();
  const download=page.waitForEvent("download");
  await page.getByRole("button",{name:"PNG",exact:true}).click();
  const data=await readFile(await (await download).path());
  expect(data.readUInt32BE(16)).toBeLessThan(900);
  expect(data.readUInt32BE(20)).toBeLessThan(300);
});
