import { expect, test } from "@playwright/test";
import { strToU8, zipSync } from "fflate";

function pptxFixture() {
  const files: Record<string, string> = {
    "ppt/presentation.xml": `<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide1.xml"/></Relationships>`,
    "ppt/slides/slide1.xml": `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:cSld><p:spTree><p:nvGrpSpPr/><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr b="1" sz="3200"/><a:t>Fixture title</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:nvSpPr><p:cNvPr id="4" name="Horizontal line"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="1000000" y="3000000"/><a:ext cx="2500000" cy="0"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom></p:spPr></p:sp><p:grpSp><p:nvGrpSpPr/><p:grpSpPr/></p:grpSp><p:pic><p:nvPicPr><p:cNvPr id="3" name="Picture"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rIdImage"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="1905000" y="1905000"/><a:ext cx="1905000" cy="1905000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld></p:sld>`,
    "ppt/slides/_rels/slide1.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdLayout" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rIdImage" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/pixel.png"/></Relationships>`,
    "ppt/slideLayouts/slideLayout1.xml": `<p:sldLayout xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr/><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Title Placeholder"/><p:cNvSpPr/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="952500" y="952500"/><a:ext cx="11000000" cy="700000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:sp></p:spTree></p:cSld></p:sldLayout>`,
  };
  const entries: Record<string, Uint8Array> = Object.fromEntries(Object.entries(files).map(([path, value]) => [path, strToU8(value)]));
  entries["ppt/media/pixel.png"] = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p6sAAAAASUVORK5CYII=", "base64");
  return Buffer.from(zipSync(entries));
}

function onePagePdf() {
  const stream = "BT /F1 16 Tf 20 45 Td (PDF fixture) Tj ET\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let source = "%PDF-1.4\n";
  const offsets = [0];
  for (let index = 0; index < objects.length; index++) { offsets.push(source.length); source += `${index + 1} 0 obj\n${objects[index]}\nendobj\n`; }
  const xrefOffset = source.length;
  source += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) source += `${String(offset).padStart(10, "0")} 00000 n \n`;
  source += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(source);
}

test("imports editable PPTX placeholders and r:embed images", async ({ page }) => {
  await page.goto("/Lycium/tools/slideshow");
  await page.locator('input[type="file"][accept*=".pptx"]').setInputFiles({ name: "layout-fixture.pptx", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", buffer: pptxFixture() });
  await expect(page.locator(".slideshow-slide")).toBeVisible();
  await expect(page.locator(".slideshow-slide [data-object-id]")).toHaveCount(3);
  await expect(page.locator(".slideshow-slide").getByText("Fixture title")).toBeVisible();
  await expect(page.locator(".slideshow-slide [data-object-id] image")).toHaveCount(1);
  await expect(page.locator(".slideshow-slide [data-object-id] line")).toHaveCount(1);
  await expect(page.getByText("Grouped PowerPoint objects are omitted; their components cannot be edited independently.")).toBeVisible();
  const titleTransform = await page.locator(".slideshow-slide [data-object-id]").filter({ hasText: "Fixture title" }).getAttribute("transform");
  expect(titleTransform).toMatch(/translate\(100(?:\.\d+)? 100(?:\.\d+)?\)/);
});

test("imports PDF pages as locked backgrounds and provides an editable slide", async ({ page }) => {
  await page.goto("/Lycium/tools/slideshow");
  await page.locator('input[type="file"][accept*=".pdf"]').setInputFiles({ name: "lesson.pdf", mimeType: "application/pdf", buffer: onePagePdf() });
  await expect(page.locator(".slideshow-slide")).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".slideshow-slide [data-object-id] image")).toHaveCount(1);
  await expect(page.getByText("PDF pages are imported as locked background images.")).toBeVisible();
  await page.getByRole("button", { name: "Draw text box" }).click();
  const slide = page.locator(".slideshow-slide"), bounds = await slide.boundingBox();
  if (!bounds) throw new Error("Slide canvas is not visible.");
  await page.mouse.move(bounds.x + bounds.width * 0.3, bounds.y + bounds.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * 0.65, bounds.y + bounds.height * 0.5);
  await page.mouse.up();
  await expect(slide.locator("[data-object-id]")).toHaveCount(2);
  const background = page.locator(".slideshow-slide [data-object-id]").first();
  await background.click({ position: { x: 10, y: 10 } });
  await expect(page.getByText("This object is locked. Unlock it to edit or remove it.")).toBeVisible();
  await page.getByRole("button", { name: "Unlock object" }).click();
  await expect(page.getByRole("button", { name: "Delete object" })).toBeVisible();
});
