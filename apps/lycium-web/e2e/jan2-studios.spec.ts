import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("database designer rejects overlong SQL identifiers and downloads valid SQL", async ({ page }) => {
  await page.goto("/Lycium/utilities/database-designer");
  await page.getByLabel("Table Name (PostgreSQL)").fill("é".repeat(32));
  await expect(page.getByRole("alert").filter({ hasText: "63 UTF-8 bytes" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download SQL" })).toBeDisabled();
  await page.getByLabel("Table Name (PostgreSQL)").fill("orders");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download SQL" }).click();
  const downloaded = await downloading;
  expect(downloaded.suggestedFilename()).toBe("orders.sql");
  expect(await readFile((await downloaded.path())!, "utf8")).toContain('CREATE TABLE "orders"');
});

test("mind map can reparent a branch while preventing cycles", async ({ page }) => {
  await page.goto("/Lycium/utilities/mind-concept-map");
  const map = page.locator(".concept-map");
  await expect(map).toHaveAttribute("aria-busy", "false");
  await map.getByLabel("New idea").fill("Parent");
  await map.getByRole("button", {name:"Add idea"}).click();
  await map.getByLabel("New idea").fill("Child");
  await map.getByRole("button", {name:"Add idea"}).click();
  await map.getByRole("button",{name:"Parent",exact:true}).click();
  await map.getByLabel("Parent idea", {exact:true}).selectOption({label:"Child"});
  await expect(map.getByRole("alert")).toContainText("descendants");
  await expect(map.getByLabel("Parent idea", {exact:true}).locator("option:checked")).toHaveText("Main idea");
  await map.getByRole("button",{name:"Child",exact:true}).click();
  await map.getByLabel("Parent idea",{exact:true}).selectOption({label:"Main idea"});
  await page.reload();
  await expect(map).toHaveAttribute("aria-busy","false");
  await map.getByRole("button",{name:"Parent",exact:true}).click();
  await map.getByRole("button",{name:"Delete Parent and its branches"}).click();
  await expect(map.getByRole("button",{name:"Child",exact:true})).toBeVisible();
});

test("mind map keeps a usable saved workspace after deleting its final map", async ({ page }) => {
  await page.goto("/Lycium/utilities/mind-concept-map");
  const map=page.locator(".concept-map");
  await expect(map).toHaveAttribute("aria-busy","false");
  await map.getByRole("button",{name:"Delete map My study map"}).click();
  await map.getByLabel("Map title").fill("Replacement workspace");
  await map.getByLabel("New idea").fill("Saved idea");
  await map.getByRole("button",{name:"Add idea"}).click();
  await expect(map.getByLabel("Current map project").locator("option:checked")).toHaveText("Replacement workspace");
  await page.reload();
  await expect(map).toHaveAttribute("aria-busy","false");
  await expect(map.getByRole("button",{name:"Saved idea",exact:true})).toBeVisible();
});

test("pricing simulator forecasts the existing cohort and resets inputs", async ({ page }) => {
  await page.goto("/Lycium/utilities/pricing-simulator");
  await page.getByLabel("Monthly price ($)",{exact:true}).fill("20");
  await page.getByLabel("Monthly cost per customer ($)").fill("5");
  await page.getByLabel("Active customers").fill("100");
  await page.getByLabel("Monthly churn (%)").fill("10");
  await page.getByText("12-month existing customer forecast",{exact:true}).click();
  const forecast=page.getByRole("table",{name:"Existing customer forecast"});
  await expect(forecast.locator("tbody tr")).toHaveCount(12);
  await expect(forecast.locator("tbody tr").nth(1)).toContainText("90.0");
  await expect(forecast.locator("tbody tr").nth(1)).toContainText("$1,800.00");
  await page.getByRole("button",{name:"Reset example assumptions"}).click();
  await expect(page.getByLabel("Monthly price ($)",{exact:true})).toHaveValue("19");
  await page.reload();
  await expect(page.getByLabel("Monthly churn (%)")).toHaveValue("4");
});

for (const route of ["vector-studio","ui-designer"]) {
  test(`${route} flushes pending project edits before creating another design`, async ({ page }) => {
    await page.goto(`/Lycium/utilities/${route}`);
    await expect(page.locator(".vector-save-state")).toHaveText("Saved", {timeout:20000});
    await page.getByLabel("Design name").fill("Preserved design");
    if (route === "ui-designer") {
      await page.getByRole("button",{name:"Mobile frame",exact:true}).click();
      await expect(page.getByText("Mobile artboard added. Add components from the toolbar.",{exact:true})).toBeVisible();
    } else {
      await page.getByRole("button",{name:"Rectangle",exact:true}).click();
      await expect(page.getByRole("spinbutton",{name:"Object X"})).toHaveValue("150");
    }
    await page.getByRole("button",{name:"New design",exact:true}).click();
    await expect(page.getByLabel("Saved designs").locator("option")).toHaveCount(2);
    await page.getByLabel("Saved designs").selectOption({label:"Preserved design"});
    await expect(page.getByLabel("Design name")).toHaveValue("Preserved design");
    const downloading=page.waitForEvent("download");
    await page.getByRole("button",{name:"Export project",exact:true}).click();
    const data=JSON.parse(await readFile((await (await downloading).path())!,"utf8"));
    expect(data.canvas.objects).toHaveLength(1);
  });
}

test("3D Studio preserves edited scene before importing another scene", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/Lycium/utilities/3d-studio");
  await expect(page.getByTestId("three-d-workspace")).toBeVisible({timeout:30000});
  await page.getByRole("button",{name:"Open project menu"}).click();
  await page.getByRole("button",{name:"New blank scene"}).click();
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("0 objects");
  const downloading=page.waitForEvent("download");
  await page.getByRole("button",{name:/Export/}).click();
  await page.getByRole("button",{name:"Lycium scene (.lyscene)"}).click();
  const data=await readFile((await (await downloading).path())!);
  await page.getByRole("button",{name:/Add object/}).click();
  await page.getByRole("button",{name:"Cube",exact:true}).click();
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("1 object");
  await page.locator('input[type="file"][accept*=".glb"]').setInputFiles({name:"import.lyscene",mimeType:"application/json",buffer:data});
  await expect(page.getByRole("status").filter({hasText:"Imported"})).toBeVisible({timeout:20000});
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("0 objects");
  // Reopen the original project and verify the edit survived the import.
  await page.getByRole("button",{name:"Open project menu"}).click();
  const options=page.locator(".lycium-3d-project-list button").filter({hasText:"Untitled Scene"});
  await expect(options).toHaveCount(2);
  await page.locator(".lycium-3d-project-list button:not(.is-active)").filter({hasText:"Untitled Scene"}).click();
  await expect(page.locator(".lycium-3d-statusbar")).toContainText("1 object");
});
