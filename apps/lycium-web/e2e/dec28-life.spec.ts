import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("maintenance records an actual previous completion and rejects an empty interval", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/home-maintenance");
  await page.getByLabel("Maintenance task name").fill("Clean vent");
  await page.getByLabel("Repeat interval in days").fill("");
  await page.getByRole("button", {name:"Add Task", exact:true}).click();
  await expect(page.locator(".maintenance-row").filter({hasText:"Clean vent"})).toHaveCount(0);
  await page.getByLabel("Repeat interval in days").fill("30");
  await page.getByLabel("Last completed (optional, defaults to today)").fill("2025-01-01");
  await page.getByRole("button", {name:"Add Task", exact:true}).click();
  await page.getByRole("button", {name:"Due now", exact:true}).click();
  const item = page.locator(".maintenance-row").filter({hasText:"Clean vent"});
  await expect(item).toContainText("Next due: 2025-01-31");
  await page.reload();
  await expect(item).toContainText("Last: 2025-01-01");
});

test("declutter corrects a completed task and undoes individual removal", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/digital-declutter");
  await page.getByLabel("Digital area").fill("Projects");
  await page.getByLabel("Declutter task", {exact:true}).fill("Clean old projects");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  const item = page.locator(".declutter-task").filter({hasText:"Clean old projects"});
  await item.getByRole("checkbox").check();
  await item.getByRole("button",{name:"Edit Clean old projects"}).click();
  await item.getByLabel("Task name").fill("Archive old projects");
  await item.getByLabel("Area",{exact:true}).fill("Archive");
  await item.getByRole("button",{name:"Save task"}).click();
  const updated = page.locator(".declutter-task").filter({hasText:"Archive old projects"});
  await expect(updated.getByRole("checkbox")).toBeChecked();
  await updated.getByRole("button",{name:"Remove Archive old projects"}).click();
  await expect(updated).toHaveCount(0);
  await page.getByRole("button",{name:"Undo removal"}).click();
  await expect(updated.getByRole("checkbox")).toBeChecked();
  await page.reload();
  await expect(updated).toContainText("Archive");
});

test("habit heatmap ends at today's date rather than month end", async ({page}) => {
  await page.clock.install({time: new Date("2026-12-05T12:00:00")});
  await openUtility(page, "/Lycium/utilities/habit-tracker");
  await page.getByLabel("New habit").fill("Read");
  await page.getByRole("button",{name:"Add habit"}).click();
  await page.getByRole("button",{name:/Mark Read .*Dec 5/}).click();
  await page.getByText("Monthly heatmap",{exact:true}).click();
  const tiles = page.locator(".habit-month-weeks span");
  await expect(tiles).toHaveCount(35);
  await expect(tiles.last()).toHaveAttribute("title","2026-12-05: Complete");
  await expect(page.locator(".habit-month-row")).toContainText("1/35");
});

test("journal records only days with actual text, retaining blank backup dates", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/daily-journal");
  await page.getByLabel("Journal entry").fill("Reflection");
  await expect(page.locator(".journal-entry-status")).toContainText("1 day(s) recorded");
  await page.getByLabel("Journal entry").fill("");
  await expect(page.locator(".journal-entry-status")).toContainText("0 day(s) recorded");
  await expect(page.getByLabel("Recorded entries")).toBeDisabled();
  await expect(page.getByRole("button",{name:"Export journal"})).toBeEnabled();
  await page.reload();
  await expect(page.locator(".journal-entry-status")).toContainText("0 day(s) recorded");
});

test("meeting planner preserves a deliberately cleared title across reload", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/meeting-planner");
  await page.getByLabel("Meeting Title").fill("");
  await page.reload();
  await expect(page.getByLabel("Meeting Title")).toHaveValue("");
});

test("chore planner restores an accidentally removed completed chore", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/chore-planner");
  await page.getByRole("button",{name:"Mark Wash dishes complete"}).click();
  await page.getByRole("button",{name:"Remove Wash dishes"}).click();
  await expect(page.getByRole("button",{name:"Mark Wash dishes incomplete"})).toHaveCount(0);
  await page.getByRole("button",{name:"Undo removal"}).click();
  await expect(page.getByRole("button",{name:"Mark Wash dishes incomplete"})).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(page.getByRole("button",{name:"Mark Wash dishes incomplete"})).toHaveAttribute("aria-pressed","true");
});
