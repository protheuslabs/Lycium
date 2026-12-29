import { expect, test } from "@playwright/test";

test("API Studio sends OPTIONS and preserves explicitly entered DELETE body", async ({page}) => {
  const target = "https://example.com/api-check";
  const seen: Array<{method: string; body: string | null}> = [];
  await page.route(target, async route => {
    seen.push({method: route.request().method(), body: route.request().postData()});
    await route.fulfill({status: 200, headers: {"Access-Control-Allow-Origin":"*"}, body:"ok"});
  });
  await page.goto("/Lycium/utilities/api-studio");
  await page.getByLabel("Request URL").fill(target);
  await page.getByLabel("Headers (JSON)").fill("{}");
  await page.getByLabel("HTTP method").selectOption("OPTIONS");
  await page.getByRole("button", {name:"Send",exact:true}).click();
  await expect(page.getByText("200 OK")).toBeVisible();
  await page.getByLabel("HTTP method").selectOption("DELETE");
  await page.getByLabel("Body (JSON / Text)").fill('{"id":"a"}');
  await page.getByRole("button", {name:"Send",exact:true}).click();
  await expect.poll(() => seen).toEqual([{method:"OPTIONS",body:null},{method:"DELETE",body:'{"id":"a"}'}]);
});

test("Spreadsheet Studio shows ABS results and propagates overflow", async ({page}) => {
  await page.goto("/Lycium/utilities/spreadsheet-studio");
  await page.waitForFunction(() => Boolean(localStorage.getItem("lycium_spreadsheet_studio_v1")));
  const cell = (address: string) => page.locator(`input[data-cell-address="${address}"]`);
  await cell("A1").fill("=ABS(-12)");
  await cell("B1").fill("=SUM(1e308,1e308)");
  await cell("C1").fill("=B1>0");
  await cell("D1").click();
  await expect(cell("A1")).toHaveValue("12");
  await expect(cell("B1")).toHaveValue("#NUM!");
  await expect(cell("C1")).toHaveValue("#NUM!");
});

test("Floor Plan Designer prevents invalid metric grid and wall settings", async ({page}) => {
  await page.goto("/Lycium/utilities/floor-plan-designer");
  const grid = page.getByLabel("Grid size");
  const wall = page.getByLabel("Wall thickness");
  await expect(grid).toHaveValue("0.1");
  await grid.fill("2");
  await wall.fill("2");
  await expect(grid).toHaveValue("0.1");
  await expect(wall).toHaveValue("0.15");
  await page.getByLabel("Measurement units").selectOption("ft");
  await grid.fill("2");
  await expect(grid).toHaveValue("2");
  await grid.fill("5");
  await expect(grid).toHaveValue("2");
});

test("Diagram Studio connection target resets when selecting a new source", async ({page}) => {
  await page.goto("/Lycium/utilities/diagram-studio");
  const tool = page.getByRole("region",{name:"Diagram Studio workspace"});
  await expect(tool.locator(".diagram-save-state")).toHaveText("Saved");
  await tool.getByRole("button",{name:"Process",exact:true}).click();
  await tool.getByRole("button",{name:"Decision",exact:true}).click();
  await tool.getByLabel("Connect to component").selectOption({label:"Process"});
  await tool.getByRole("button",{name:"Document",exact:true}).click();
  await expect(tool.getByLabel("Connect to component")).toHaveValue("");
  await expect(tool.getByRole("button",{name:"Connect components"})).toBeDisabled();
});

test("Vector Studio rejects an invalid canvas snapshot and empty SVG", async ({page}) => {
  await page.goto("/Lycium/utilities/vector-studio");
  await expect(page.getByRole("button",{name:"Rectangle",exact:true})).toBeEnabled();
  const date = new Date().toISOString();
  await page.locator('input[accept="application/json,.json"]').setInputFiles({name:"invalid.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({schemaVersion:1,id:"invalid",title:"Invalid",createdAt:date,updatedAt:date,canvas:{}}))});
  await expect(page.getByText("The vector document canvas data is invalid.")).toBeVisible();
  await page.locator('input[accept="image/svg+xml,.svg"]').setInputFiles({name:"blank.svg",mimeType:"image/svg+xml",buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>')});
  await expect(page.getByText("This SVG could not be imported.",{exact:false})).toBeVisible();
});

test("Vector Studio imported projects cannot redo another document's edits", async ({page}) => {
  await page.goto("/Lycium/utilities/vector-studio");
  const rectangle = page.getByRole("button",{name:"Rectangle",exact:true});
  await expect(rectangle).toBeEnabled();
  await rectangle.click();
  const undo = page.getByRole("button",{name:"Undo",exact:true});
  const redo = page.getByRole("button",{name:"Redo",exact:true});
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(redo).toBeEnabled();
  await expect(page.locator(".vector-save-state")).toHaveText("Saved");
  const date = new Date().toISOString();
  await page.locator('input[accept="application/json,.json"]').setInputFiles({name:"blank.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({schemaVersion:1,kind:"vector",id:"blank",title:"A new project",createdAt:date,updatedAt:date,canvas:{version:"7.4.0",objects:[]}}))});
  await expect(page.getByLabel("Design name")).toHaveValue("A new project copy");
  await expect(page.locator(".vector-save-state")).toHaveText("Saved");
  await expect(redo).toBeDisabled();
});
