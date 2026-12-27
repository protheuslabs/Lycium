import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("contact dates can be backdated, corrected and sorted by oldest check-in", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/relationship-manager");
  await page.getByLabel("Contact name").fill("Taylor");
  await page.getByLabel("Last check-in date").fill("2025-01-05");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByLabel("Contact name").fill("Cameron");
  await page.getByLabel("Last check-in date").fill("2024-01-01");
  await page.getByRole("button",{name:"Add",exact:true}).click();
  await page.getByRole("button",{name:"Oldest check-in first"}).click();
  await expect(page.locator(".relationship-card").first()).toContainText("Cameron");
  await page.getByRole("button",{name:"Edit Taylor"}).click();
  await page.locator(".planner-inline-edit").getByLabel("Last check-in").fill("2023-12-01");
  await page.getByRole("button",{name:"Save contact"}).click();
  await expect(page.locator(".relationship-card").first()).toContainText("Taylor");
  await page.reload();
  await expect(page.locator(".relationship-card").filter({hasText:"Taylor"})).toContainText("2023-12-01");
});

test("poll rejects duplicate options and counts participants across multiple votes", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/schedule-poll");
  await page.getByLabel("Candidate time slot").fill("  TUE   3:00 PM ");
  await expect(page.getByRole("button",{name:"Add Slot"})).toBeDisabled();
  await expect(page.locator(".schedule-poll").getByText("This candidate time already exists.")).toBeVisible();
  await expect(page.locator(".poll-options header")).toContainText("2 participants");
  await page.getByLabel("Your name for voting").fill("Sam");
  await page.locator(".poll-option").filter({hasText:"Wed 5:00 PM"}).getByRole("button",{name:"Vote",exact:true}).click();
  await expect(page.locator(".poll-options header")).toContainText("2 participants");
  await page.getByLabel("Your name for voting").fill("Taylor");
  await page.locator(".poll-option").filter({hasText:"Wed 5:00 PM"}).getByRole("button",{name:"Vote",exact:true}).click();
  await expect(page.locator(".poll-options header")).toContainText("3 participants");
  await page.getByRole("button",{name:"Edit Wed 5:00 PM"}).click();
  await page.locator(".planner-inline-edit").getByLabel("Time option").fill("Tue 3:00 PM");
  await expect(page.getByRole("button",{name:"Save time"})).toBeDisabled();
});

test("SOP downloads Markdown and resets completion while preserving procedure", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/sop-builder");
  await page.getByLabel("SOP title").fill("Release procedure");
  await page.getByLabel("New procedure step").fill("Review outcomes");
  await page.getByRole("button",{name:"Add step"}).click();
  await page.locator(".utility-chemistry").getByRole("checkbox").first().check();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button",{name:"Download Markdown"}).click();
  const downloaded = await downloading;
  expect(downloaded.suggestedFilename()).toBe("procedure.md");
  const path = await downloaded.path();
  expect(await readFile(path!, "utf8")).toContain("1. [x] Run TypeScript & unit tests");
  await page.getByRole("button",{name:"Reset completion"}).click();
  await expect(page.locator(".utility-chemistry").getByRole("checkbox").first()).not.toBeChecked();
  await page.reload();
  await expect(page.getByLabel("Edit step 3")).toHaveValue("Review outcomes");
  await expect(page.locator(".utility-chemistry").getByRole("checkbox").first()).not.toBeChecked();
});

test("screen time retrospective entries are corrected and exported by selected period", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/screen-time-journal");
  const date = page.locator(".screen-time-form").getByLabel("Usage date");
  const current = await date.inputValue();
  await date.fill("2023-01-01");
  await page.getByLabel("App or site",{exact:true}).fill("Old reader");
  await page.getByRole("button",{name:"Log",exact:true}).click();
  await date.fill(current);
  await page.getByLabel("App or site",{exact:true}).fill("New reader");
  await page.getByRole("button",{name:"Log",exact:true}).click();
  await expect(page.locator(".screen-time-row")).toHaveCount(1);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button",{name:"Export period"}).click();
  const download = await downloading;
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv).toContain("New reader");
  expect(csv).not.toContain("Old reader");
  await page.getByRole("button",{name:"All",exact:true}).click();
  await page.getByRole("button",{name:"Edit Old reader entry"}).click();
  await page.locator(".planner-inline-edit").getByLabel("Usage date").fill(current);
  await page.getByRole("button",{name:"Save entry"}).click();
  await page.getByRole("button",{name:"7 days"}).click();
  await expect(page.locator(".screen-time-row")).toHaveCount(2);
  await expect(page.locator(".screen-time-total")).toHaveText("1h 0m");
});

test("daily dashboard does not complete blanks or carry completion to changed priorities", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/life-dashboard");
  const check = page.getByLabel("Complete priority 1");
  await expect(check).toBeDisabled();
  await page.getByLabel("Priority 1",{exact:true}).fill("First priority");
  await check.check();
  await expect(page.getByRole("progressbar",{name:"Daily priorities completed"})).toHaveAttribute("aria-valuenow","1");
  await page.getByLabel("Priority 1",{exact:true}).fill("Replacement priority");
  await expect(check).not.toBeChecked();
  await expect(page.getByRole("progressbar",{name:"Daily priorities completed"})).toHaveAttribute("aria-valuenow","0");
});

test("an open daily dashboard resets at local midnight and saves the new date", async ({page}) => {
  await page.clock.install({time:new Date(2026,11,26,23,55,0)});
  await openUtility(page,"/Lycium/utilities/life-dashboard");
  await page.getByLabel("Priority 1",{exact:true}).fill("Yesterday priority");
  await page.getByLabel("Complete priority 1").check();
  await page.clock.fastForward(301_000);
  await expect(page.getByLabel("Priority 1",{exact:true})).toHaveValue("");
  await expect(page.getByLabel("Complete priority 1")).toBeDisabled();
  await page.getByLabel("Priority 1",{exact:true}).fill("Fresh priority");
  await page.reload();
  await expect(page.getByLabel("Priority 1",{exact:true})).toHaveValue("Fresh priority");
});
