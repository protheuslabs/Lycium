import { expect, test } from "@playwright/test";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

test("Color Contrast applies passing nearby foreground and keeps exact source swatch", async ({page}) => {
  await page.goto("/Lycium/utilities/color-contrast-studio");
  const foreground = page.getByRole("textbox", {name:"Foreground hex"});
  const background = page.getByRole("textbox", {name:"Background hex"});
  await foreground.fill("#123456");
  await expect(page.getByRole("button",{name:"Use #123456 as foreground color"})).toBeVisible();
  await foreground.fill("#888888");
  await background.fill("#ffffff");
  const results = page.getByRole("region", {name:"WCAG contrast results"});
  await expect(results.getByText("AA · normal text", {exact:true}).locator("..")).toContainText("Fail");
  await page.getByRole("button",{name:/Use nearby AA text/}).click();
  await expect(results.getByText("AA · normal text",{exact:true}).locator("..")).toContainText("Pass");
  await expect(background).toHaveValue("#ffffff");
});

test("API Studio preserves whitespace body and exposes exact raw response", async ({page}) => {
  const target = "https://example.com/dec31-api-check";
  const payloads: Array<string|null> = [];
  const response = '{"n":  42}  ';
  await page.route(target, async route => {
    payloads.push(route.request().postData());
    await route.fulfill({status:200, headers:{"Access-Control-Allow-Origin":"*"}, body:response});
  });
  await page.goto("/Lycium/utilities/api-studio");
  await page.getByLabel("Request URL").fill(target);
  await page.getByLabel("Headers (JSON)").fill("{}");
  await page.getByLabel("HTTP method").selectOption("POST");
  await page.getByLabel("Body (JSON / Text)").fill("   ");
  await page.getByRole("button",{name:"Send",exact:true}).click();
  await expect(page.getByText("200 OK")).toBeVisible();
  await expect.poll(() => payloads).toEqual(["   "]);
  await page.getByRole("button",{name:"Raw body",exact:true}).click();
  await expect.poll(() => page.locator(".api-studio-response pre").textContent()).toBe(response);
  await page.getByRole("button",{name:"Body",exact:true}).click();
  await expect.poll(() => page.locator(".api-studio-response pre").textContent()).toBe(JSON.stringify({n:42},null,2));
});

test("SQL Scratchpad imports colliding reserved names without overwriting and identifies partial CSV", async ({page}) => {
  test.setTimeout(90000);
  // Exercise the genuine locked worker and WASM without a third-party CDN
  // dependency in CI. Direct production verification uses the actual CDN.
  if (process.env.LYCIUM_E2E_REAL_DUCKDB_CDN !== "1") await page.context().route(/^https:\/\/cdn\.jsdelivr\.net\/npm\/@duckdb\/duckdb-wasm@1\.33\.1-dev57\.0\/dist\/duckdb-(?:browser-(?:eh|mvp|coi)(?:\.pthread)?\.worker\.js|(?:eh|mvp|coi)\.wasm)$/, async route=>{
    const leaf = new URL(route.request().url()).pathname.split("/").pop()!;
    await route.fulfill({path:require.resolve("@duckdb/duckdb-wasm/dist/"+leaf), contentType:leaf.endsWith(".wasm")?"application/wasm":"application/javascript",headers:{"access-control-allow-origin":"*"}});
  });
  await page.goto("/Lycium/utilities/sql-scratchpad");
  await expect(page.getByText("DuckDB-WASM is ready.",{exact:false})).toBeVisible({timeout:60000});
  const input = page.locator('input[type="file"]');
  await input.setInputFiles({name:"select.csv",mimeType:"text/csv",buffer:Buffer.from("amount\n123\n")});
  await expect(page.getByRole("button",{name:"select",exact:true})).toBeEnabled({timeout:30000});
  await expect(page.locator(".utility-table-wrap")).toContainText("123");
  await input.setInputFiles({name:"select.csv",mimeType:"text/csv",buffer:Buffer.from("amount\n456\n")});
  await expect(page.getByRole("button",{name:"select_2",exact:true})).toBeEnabled({timeout:30000});
  await expect(page.locator(".utility-table-wrap")).toContainText("456");
  await page.getByRole("button",{name:"select",exact:true}).click();
  await expect(page.locator(".utility-table-wrap")).toContainText("123");
  const editor = page.locator(".utility-sql-ide .database-studio-sql-editor .cm-content");
  await editor.fill("SELECT * FROM range(501);");
  await page.getByRole("button",{name:"Run query"}).click();
  await expect(page.getByRole("button",{name:"Export preview CSV"})).toBeVisible({timeout:30000});
  await expect(page.getByText("Only the 500 displayed rows will be exported.",{exact:false})).toBeVisible();
});

test("Spreadsheet paste rejects overflow atomically and creates a unique worksheet", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("lycium_spreadsheet_studio_v1", JSON.stringify({sheets:[{id:"a",name:"Sheet 2",data:{Z40:"keep"}}],activeSheetId:"a"})));
  await page.goto("/Lycium/utilities/spreadsheet-studio");
  const last = page.locator('input[data-cell-address="Z40"]');
  await expect(last).toHaveValue("keep");
  await last.evaluate(element => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "replace\toverflow");
    element.dispatchEvent(new ClipboardEvent("paste",{clipboardData,bubbles:true,cancelable:true}));
  });
  await expect(page.getByText("No cells were changed.",{exact:false})).toBeVisible();
  await expect(last).toHaveValue("keep");
  await page.getByRole("button",{name:"＋ Sheet"}).click();
  await expect(page.getByRole("tab",{name:"Sheet 1",exact:true})).toHaveAttribute("aria-selected","true");
  await expect(page.getByRole("tab",{name:"Sheet 2",exact:true})).toHaveCount(1);
});
