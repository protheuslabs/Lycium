import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("diagram connects without dragging and arranges feedback edges in bounded columns", async ({page}) => {
  await page.goto("/Lycium/utilities/diagram-studio");
  const tool = page.getByRole("region",{name:"Diagram Studio workspace"});
  await expect(tool.locator(".diagram-save-state")).toHaveText("Saved");
  await tool.getByRole("button",{name:"Process",exact:true}).click();
  await tool.getByRole("button",{name:"Decision",exact:true}).click();
  await tool.getByRole("combobox",{name:"Connect to component"}).selectOption({label:"Process"});
  await tool.getByRole("button",{name:"Connect components"}).click();
  await expect(tool.getByRole("group",{name:/Edge from/})).toHaveCount(1);
  await tool.getByRole("button",{name:"Process Process"}).click();
  await tool.getByRole("combobox",{name:"Connect to component"}).selectOption({label:"Decision"});
  await tool.getByRole("button",{name:"Connect components"}).click();
  await tool.getByRole("button",{name:"Auto arrange"}).click();
  const download = page.waitForEvent("download");
  await tool.getByRole("button",{name:"Export diagram"}).click();
  const data = JSON.parse(await readFile((await (await download).path())!,"utf8"));
  expect(data.connections).toHaveLength(2);
  expect(data.nodes.map((node:{position:{x:number}})=>node.position.x)).toEqual([80,320]);
});

test("floor plan refuses destructive resize and exports full plan while zoomed", async ({page}) => {
  await page.goto("/Lycium/utilities/floor-plan-designer");
  await expect(page.locator(".floor-plan-save-state")).toHaveText("Saved");
  await page.getByRole("button",{name:"Add door"}).click();
  await page.getByRole("button",{name:/door · north/}).click();
  await page.getByRole("spinbutton",{name:"Opening position"}).fill("5");
  await page.getByRole("spinbutton",{name:"Room width"}).fill("4");
  await expect(page.getByRole("spinbutton",{name:"Room width"})).toHaveValue("6");
  await page.getByRole("button",{name:"Zoom in"}).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button",{name:"Export SVG plan"}).click();
  expect(await readFile((await (await download).path())!,"utf8")).toContain('viewBox="0 0 1000 700"');
});

test("screenshot studio exports named PNG with exact resulting dimensions", async ({page}) => {
  await page.goto("/Lycium/utilities/screenshot-studio");
  // A real synthetic SVG is decoded and rendered by Canvas.
  await page.locator('input[type=file]').setInputFiles({name:"sample.svg",mimeType:"image/svg+xml",buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80"><rect width="100" height="80" fill="red"/></svg>')});
  await expect(page.getByText("Output: 196 × 176 px")).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByRole("button",{name:"Export PNG"}).click();
  const download = await dl;
  expect(download.suggestedFilename()).toBe("sample-styled.png");
  const bytes = await readFile((await download.path())!);
  expect(bytes.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(bytes.readUInt32BE(16)).toBe(196);
  expect(bytes.readUInt32BE(20)).toBe(176);
  await page.locator('input[type=file]').setInputFiles({name:"text.txt",mimeType:"text/plain",buffer:Buffer.from("not an image")});
  await expect(page.getByText("Choose an image file.")).toBeVisible();
});
test("responsive preview preserves the loaded iframe while correcting invalid dimensions", async ({page}) => {
  await page.goto("/Lycium/utilities/responsive-preview");
  const iframe = page.locator('iframe[title="Responsive preview"]');
  await expect(iframe).toBeAttached();
  await iframe.evaluate(el=>el.setAttribute("data-preserved","true"));
  await page.getByRole("spinbutton",{name:"Viewport width"}).fill("100");
  await expect(page.getByText(/Showing the last valid viewport/)).toBeVisible();
  await expect(iframe).toHaveAttribute("data-preserved","true");
  await expect(iframe).toHaveCSS("width","390px");
  await page.getByRole("spinbutton",{name:"Viewport width"}).fill("500");
  await expect(iframe).toHaveAttribute("data-preserved","true");
  await expect(iframe).toHaveCSS("width","500px");
});
test("vector studio renames selected layers and retains their names on export", async ({page}) => {
  await page.goto("/Lycium/utilities/vector-studio");
  await expect(page.locator(".vector-save-state")).toHaveText("Saved");
  await page.getByRole("button",{name:"Rectangle",exact:true}).press("Space");
  await expect(page.getByRole("textbox",{name:"Layer name"})).toHaveValue("Rectangle 1");
  await page.getByRole("textbox",{name:"Layer name"}).fill("Hero block");
  await expect(page.getByRole("textbox",{name:"Layer name"})).toHaveValue("Hero block");
  const layers = page.getByRole("complementary",{name:"Layers"});
  if (await layers.isVisible()) await expect(layers.getByRole("button",{name:"◇ Hero block",exact:true})).toBeVisible();
  const dl = page.waitForEvent("download");
  await page.getByRole("button",{name:"Export project"}).click();
  const data = JSON.parse(await readFile((await (await dl).path())!,"utf8"));
  expect(data.canvas.objects.some((o:{name:string})=>o.name==="Hero block")).toBe(true);
});
