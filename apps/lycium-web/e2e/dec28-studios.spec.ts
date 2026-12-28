import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("Database Designer edits columns and exports valid composite primary key SQL", async ({page}) => {
  await page.goto("/Lycium/utilities/database-designer");
  await page.getByLabel("Table Name (PostgreSQL)").fill("order");
  await page.getByLabel("Column 2 name").fill("select");
  await page.getByLabel("Column 2 primary key").check();
  await page.getByRole("button",{name:"Remove column 3"}).click();
  await expect(page.locator("pre").filter({hasText:"CREATE TABLE"})).toContainText('PRIMARY KEY ("id", "select")');
  await page.getByLabel("Column 2 name").fill("id");
  await expect(page.getByRole("alert").filter({hasText:"uniquely named"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Copy SQL"})).toBeDisabled();
});

test("Form Builder preserves conditional ordering and clears stale bounds on changing field type",async({page})=>{
  await page.goto("/Lycium/utilities/form-builder");
  const editors=page.locator(".form-builder-field-edit");
  await editors.nth(1).getByLabel("Show when").selectOption("name");
  await expect(editors.nth(1).getByRole("button",{name:"Move up"})).toBeDisabled();
  await editors.nth(0).getByLabel("Minimum length").fill("12");
  await page.getByLabel("Field 1 type").selectOption("number");
  await expect(editors.nth(0).getByLabel("Minimum value")).toHaveValue("");
});

test("Mind Map preserves a nested branch through edits and reload", async ({page})=>{
  await page.goto("/Lycium/utilities/mind-concept-map");
  const map=page.locator(".concept-map");
  await expect(map).toHaveAttribute("aria-busy","false");
  await map.getByLabel("New idea").fill("Parent");
  await map.getByRole("button",{name:"Add idea"}).click();
  await map.getByLabel("New idea").fill("Child");
  await map.getByRole("button",{name:"Add idea"}).click();
  await map.getByRole("button",{name:"Parent",exact:true}).click();
  await map.getByLabel("Selected idea text").fill("");
  await map.getByLabel("Selected idea text").fill("Renamed parent");
  await map.getByLabel("Map title").fill("Nested map");
  await expect(map.getByLabel("Current map project").locator("option:checked")).toHaveText("Nested map");
  await page.reload();
  await expect(map.getByRole("button",{name:"Renamed parent",exact:true})).toBeVisible();
  await map.getByRole("button",{name:"Renamed parent",exact:true}).click();
  await map.getByRole("button",{name:"Delete Renamed parent and its branches"}).click();
  await expect(map.getByRole("button",{name:"Child",exact:true})).toHaveCount(0);
});

test("Website Studio renames a page while preserving its path and insertion works after page switching", async({page})=>{
  await page.goto("/Lycium/utilities/website-builder");
  await expect(page.locator(".ws-studio")).toHaveAttribute("data-ready","true");
  await page.getByLabel("Website template").selectOption("saas");
  page.once("dialog",d=>d.accept("Catalog"));
  await page.getByRole("button",{name:"+ Page",exact:true}).click();
  page.once("dialog",d=>d.accept("Learning catalog"));
  await page.getByRole("button",{name:"Rename page",exact:true}).click();
  await page.getByLabel("Current page").selectOption({label:"Home"});
  // Arm an insertion target on Home then switch pages; adding must not silently do nothing.
  await page.getByRole("button",{name:"Insert an element after heading",exact:true}).first().press("Enter");
  await page.getByLabel("Current page").selectOption({label:"Learning catalog"});
  await page.getByRole("button",{name:"+ paragraph",exact:true}).click();
  const downloading=page.waitForEvent("download");
  await page.getByRole("button",{name:"Export project",exact:true}).click();
  const exportData=JSON.parse(await readFile((await (await downloading).path())!,"utf8"));
  const selected=exportData.project.pages.find((p:{name:string})=>p.name==="Learning catalog");
  expect(selected.slug).toBe("catalog.html");
  expect(selected.nodes.some((node:{kind:string})=>node.kind==="paragraph")).toBe(true);
});
