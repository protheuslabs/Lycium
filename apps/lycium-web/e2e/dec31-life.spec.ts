import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("wardrobe matching CSV contains only visible garments, safely quoted", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/wardrobe-planner");
  await page.getByLabel("Clothing item").fill('=Custom "shoe"');
  await page.getByLabel("Clothing category",{exact:true}).selectOption("Shoes");
  await page.getByRole("button", {name:"Add Item"}).click();
  await page.getByLabel("Filter clothing category").selectOption("Shoes");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", {name:"Export matching items"}).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe("lycium-wardrobe-matching.csv");
  expect(await readFile((await file.path())!, "utf8")).toBe('"Clothing item","Category","Season"\r\n"White Sneakers","Shoes","All"\r\n"\'=Custom ""shoe""","Shoes","All"');
});

test("wardrobe accidental deletions preserve garment order and attributes on undo", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/wardrobe-planner");
  await page.getByRole("button", {name:"Remove Navy Hoodie"}).click();
  await page.getByRole("button", {name:"Remove White Sneakers"}).click();
  await page.getByRole("button", {name:"Undo removed items (2)"}).click();
  await expect(page.getByRole("button",{name:"Remove Navy Hoodie"})).toBeVisible();
  await expect(page.locator(".utility-list-card .utility-list-row").first()).toContainText("Navy Hoodie");
  await page.reload();
  await expect(page.getByText("Outerwear · Cold")).toBeVisible();
});

test("maintenance undo completion restores overdue schedule and its persisted date", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/home-maintenance");
  await page.getByLabel("Maintenance task name").fill("Inspect boiler");
  await page.getByLabel("Repeat interval in days").fill("5");
  await page.getByLabel("Last completed (optional, defaults to today)").fill("2020-01-03");
  await page.getByRole("button",{name:"Add Task"}).click();
  await page.getByRole("button",{name:"Due now",exact:true}).click();
  const row = page.locator(".maintenance-row").filter({hasText:"Inspect boiler"});
  await expect(row).toContainText("Next due: 2020-01-08");
  await row.getByRole("button",{name:"Mark Done Today"}).click();
  await expect(row).toHaveCount(0);
  await page.getByRole("button",{name:"Undo last completion"}).click();
  await expect(row).toContainText("Next due: 2020-01-08");
  await page.reload();
  await expect(row).toContainText("Last: 2020-01-03");
});

test("maintenance deleted task schedule can be recovered", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/home-maintenance");
  await page.getByRole("button", {name:"Remove Replace HVAC / Air Filter"}).click();
  await expect(page.getByText("Replace HVAC / Air Filter",{exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:"Undo removed tasks (1)"}).click();
  await page.reload();
  await expect(page.locator(".maintenance-row").filter({hasText:"Replace HVAC / Air Filter"})).toContainText("Every 90 days");
});

test("chore recovery restores original checklist order including state", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/chore-planner");
  await page.getByRole("button",{name:"Mark Wash dishes complete",exact:true}).click();
  await page.getByRole("button",{name:"Remove Wash dishes"}).click();
  await page.getByRole("button",{name:"Undo removal"}).click();
  await expect(page.locator(".chore-row").first()).toContainText("Wash dishes");
  await expect(page.getByRole("button",{name:"Mark Wash dishes incomplete"})).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(page.locator(".chore-row").first()).toContainText("Wash dishes");
});

test("declutter bulk recovery restores original task order and status", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/digital-declutter");
  const rows = page.locator(".declutter-task");
  const original = await rows.locator(".declutter-area").allTextContents();
  await rows.nth(0).getByRole("checkbox").check();
  await rows.nth(1).getByRole("checkbox").check();
  await page.getByRole("button",{name:"Remove completed",exact:true}).click();
  await page.getByRole("button",{name:"Undo removal"}).click();
  await expect(rows.locator(".declutter-area")).toHaveText(original);
  await expect(rows.nth(0).getByRole("checkbox")).toBeChecked();
  await expect(rows.nth(1).getByRole("checkbox")).toBeChecked();
  await page.reload();
  await expect(rows.locator(".declutter-area")).toHaveText(original);
});

test("declutter exports the selected status and area exclusively", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/digital-declutter");
  const row = page.locator(".declutter-task").filter({hasText:"Email Inbox"});
  await row.getByRole("checkbox").check();
  await page.getByRole("button",{name:"Completed",exact:true}).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button",{name:"Export matching tasks"}).click();
  const file = await downloading;
  const csv = await readFile((await file.path())!, "utf8");
  expect(csv).toContain('"Email Inbox","Archive or delete old promotional emails & unsubscribe from 5 lists","Completed"');
  expect(csv).not.toContain("Downloads Folder");
});

async function addAction(page: import("@playwright/test").Page, task:string, owner:string) {
  await page.getByLabel("Action item",{exact:true}).fill(task);
  await page.getByLabel("Owner (optional)").fill(owner);
  await page.getByRole("button",{name:"Add action"}).click();
}

test("meeting actions are searchable by owner/task and completion, without deleting hidden records", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/meeting-planner");
  await addAction(page,"Send recap","Alex");
  await addAction(page,"Book room","Sam");
  await page.getByRole("checkbox",{name:"Send recap"}).check();
  await page.getByRole("button",{name:"Completed",exact:true}).click();
  await page.getByLabel("Search actions by task or owner").fill("Alex recap");
  await expect(page.getByRole("checkbox",{name:"Send recap"})).toBeChecked();
  await expect(page.getByRole("checkbox",{name:"Book room"})).toHaveCount(0);
  await page.getByRole("button",{name:"All actions"}).click();
  await page.getByLabel("Search actions by task or owner").clear();
  await expect(page.getByRole("checkbox",{name:"Book room"})).toBeVisible();
});

test("meeting removed action retains owner, status and position when restored", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/meeting-planner");
  await addAction(page,"Send recap","Alex");
  await addAction(page,"Book room","Sam");
  await page.getByRole("checkbox",{name:"Send recap"}).check();
  await page.getByRole("button",{name:"Remove action Send recap"}).click();
  await page.getByRole("button",{name:"Undo removed actions (1)"}).click();
  const actions = page.getByRole("region",{name:"Follow-up checklist"});
  await expect(actions.getByRole("checkbox").first()).toHaveAccessibleName("Send recap");
  await expect(actions.getByRole("checkbox",{name:"Send recap"})).toBeChecked();
  await expect(actions.getByText("Owner: Alex")).toBeVisible();
  await page.reload();
  await expect(actions.getByRole("checkbox",{name:"Send recap"})).toBeChecked();
});

test("screen time daily totals sum corrected entries and respect period", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/screen-time-journal");
  const day = await page.getByLabel("Usage date").inputValue();
  for (const app of ["App one","App two"]) {
    await page.getByLabel("App or site",{exact:true}).fill(app);
    await page.getByLabel("Minutes used").fill("40");
    await page.getByRole("button",{name:"Log",exact:true}).click();
  }
  await page.getByLabel("Usage date").fill("2020-01-03");
  await page.getByLabel("App or site",{exact:true}).fill("Old app");
  await page.getByRole("button",{name:"Log",exact:true}).click();
  await page.getByText("Daily totals (1 logged day)",{exact:true}).click();
  const daily = page.locator(".screen-time-summary details .utility-list-row");
  await expect(daily.filter({hasText:day})).toContainText("1h 20m");
  await expect(daily).toHaveCount(1);
  await page.getByRole("button",{name:"Edit App two entry"}).click();
  await page.locator(".planner-inline-edit").getByLabel("Minutes").fill("20");
  await page.getByRole("button",{name:"Save entry"}).click();
  await expect(daily.filter({hasText:day})).toContainText("1h 0m");
  await page.getByRole("button",{name:"All",exact:true}).click();
  await expect(daily.filter({hasText:"2020-01-03"})).toContainText("0h 40m");
});
