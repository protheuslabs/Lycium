import { test, expect } from "@playwright/test";

test("line chart retains single observation, labels and signed axis", async ({page}) => {
  await page.goto("/Lycium/utilities/chart-builder");
  await page.getByRole("combobox", { name: "Type", exact: true }).selectOption("line");
  await page.getByLabel("Data (Label, Value per line)").fill("Only,-20");
  const plot = page.getByRole("img", {name:"Weekly Study Minutes"});
  await expect(plot.locator("circle")).toHaveAttribute("cx","262");
  await expect(plot.locator("circle")).toHaveAttribute("aria-label","Only: -20");
  await expect(plot.locator("text").filter({hasText:/^-20$/})).toHaveCount(1);
  await expect(plot.locator("text").filter({hasText:/^Only$/})).toHaveCount(1);
});

test("financial import rejects missing assumptions and shows opening liquidity", async ({page}) => {
  await page.goto("/Lycium/utilities/financial-modeling");
  await expect(page.getByLabel("Starting cash")).toBeVisible();
  await expect(page.getByText("Saved", {exact:true})).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({
    name:"invalid.json", mimeType:"application/json", buffer:Buffer.from(JSON.stringify({schemaVersion:1,id:"fixture",title:"Invalid",currency:"USD",horizonMonths:1,initialCash:1,revenueStreams:[],operatingExpenses:[],personnelExpenses:[],capitalExpenses:[],financing:[{id:"a",name:"Funding",month:1}],scenarios:[{id:"b",name:"Base",revenueMultiplier:1,growthAdjustmentPct:0,expenseMultiplier:1,capitalMultiplier:1}]}))
  });
  await expect(page.getByRole("region", {name:"Financial Modeling Studio"}).getByRole("alert")).toContainText("finite numbers");
  await page.getByLabel("Starting cash").fill("-1");
  await expect(page.getByLabel("Base scenario summary")).toContainText("Below zero at opening");
});

test("argument filter and undo preserve unfiltered points after reload", async ({page}) => {
  await page.goto("/Lycium/utilities/argument-mapper");
  const filter = page.getByLabel("Show argument points");
  await filter.selectOption("objection");
  await expect(page.locator(".utility-list-row")).toHaveCount(1);
  await page.getByRole("button", {name:/Remove Some specialized courses/}).click();
  await expect(page.getByText("No matching points.")).toBeVisible();
  await page.getByRole("button", {name:"Undo removal"}).click();
  await expect(page.locator(".utility-list-row")).toHaveCount(1);
  await filter.selectOption("all");
  await expect(page.locator(".utility-list-row")).toHaveCount(3);
  await page.reload();
  await expect(page.locator(".utility-list-row")).toHaveCount(3);
});

test("database query tabs isolate editor undo and ignore stale result after switching", async ({page}) => {
  test.setTimeout(120_000);
  await page.goto("/Lycium/utilities/database-studio");
  await page.getByRole("button", {name:"New database"}).click();
  await page.getByLabel("New local PostgreSQL database").fill("Tab isolation");
  await page.locator("form").getByRole("button", {name:"Create database"}).click();
  await expect(page.getByText("PostgreSQL is ready.", {exact:false})).toBeVisible({timeout:60_000});
  const editor = page.locator(".database-studio-sql-editor .cm-content");
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("SELECT 72 AS old_result;");
  await page.getByRole("button",{name:"New query"}).click();
  await expect(editor).toContainText("SELECT version();");
  await editor.click();
  await editor.press("ControlOrMeta+z");
  await expect(editor).toContainText("SELECT version();");
  await page.getByRole("tab",{name:"Query 1.sql"}).click();
  await expect(editor).toContainText("SELECT 72 AS old_result;");
  await page.getByRole("button",{name:"Run",exact:true}).click();
  await page.getByRole("tab",{name:"Query 2.sql"}).click();
  await expect(page.getByText("Run a query to see real PostgreSQL results here.")).toBeVisible();
  await expect(page.locator(".database-studio-results-grid")).toHaveCount(0);
  // Query results are tab-specific, but committed schema changes still belong
  // to this database after switching away from the originating query.
  await editor.click();
  await editor.press("ControlOrMeta+a");
  await page.keyboard.insertText("CREATE TABLE tab_switch_schema (id INTEGER PRIMARY KEY);");
  await page.getByRole("button",{name:"Run",exact:true}).click();
  await page.getByRole("tab",{name:"Query 1.sql"}).click();
  const expand = page.getByRole("button",{name:"Expand database explorer"});
  if (await expand.isVisible()) await expand.click();
  await expect(page.getByRole("button",{name:"Open data from public.tab_switch_schema"})).toBeVisible({timeout:30000});
  await expect(page.locator(".database-studio-results-grid")).toHaveCount(0);
});
