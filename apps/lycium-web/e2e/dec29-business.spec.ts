import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("time tracker reveals older sessions and restores deleted records", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-time-tracker-v1")) localStorage.setItem("lycium-time-tracker-v1", JSON.stringify(Array.from({length:16}, (_, i) => ({id:String(i),activity:`Task ${i+1}`,project:"Project",seconds:60,endedAt:"2026-12-28T12:00:00Z"}))));
  });
  await openUtility(page,"/Lycium/utilities/time-tracker");
  await expect(page.getByRole("button",{name:"Edit Task 16",exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:"Show all 16 sessions"}).click();
  await expect(page.getByRole("button",{name:"Edit Task 16",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Delete Task 16",exact:true}).click();
  await expect(page.getByRole("button",{name:"Edit Task 16",exact:true})).toHaveCount(0);
  await page.getByRole("button",{name:"Undo deletion"}).click();
  await expect(page.getByRole("button",{name:"Edit Task 16",exact:true})).toBeVisible();
  await page.reload();
  await page.getByRole("button",{name:"Show all 16 sessions"}).click();
  await expect(page.getByRole("button",{name:"Edit Task 16",exact:true})).toBeVisible();
});

test("deleting the timebox under edit resets the form", async ({ page }) => {
  await openUtility(page,"/Lycium/utilities/timeboxing-planner");
  const planner = page.locator(".timeboxing-planner");
  await planner.getByLabel("Planning day").fill("2026-12-29");
  await planner.getByLabel("Task or activity").fill("Draft task");
  await planner.getByRole("button",{name:"Add time block"}).click();
  await planner.getByRole("button",{name:"Edit Draft task"}).click();
  await planner.getByRole("button",{name:"Delete Draft task"}).click();
  await expect(planner.getByRole("button",{name:"Add time block"})).toBeVisible();
  await expect(planner.getByLabel("Task or activity")).toHaveValue("");
});

test("schedule poll treats spacing aliases as one person and removes deleted edit", async ({ page }) => {
  await openUtility(page,"/Lycium/utilities/schedule-poll");
  const option = page.locator(".poll-option").filter({hasText:"Wed 5:00 PM"});
  await page.getByLabel("Your name for voting").fill("Ada Lovelace");
  await option.getByRole("button",{name:"Vote",exact:true}).click();
  await page.getByLabel("Your name for voting").fill("  ADA   LOVELACE ");
  await expect(option.getByRole("button",{name:"Remove vote"})).toBeVisible();
  await option.getByRole("button",{name:"Remove vote"}).click();
  await expect(option).toContainText("1 vote");
  await page.getByRole("button",{name:"Edit Wed 5:00 PM"}).click();
  await page.getByRole("button",{name:"Remove Wed 5:00 PM"}).click();
  await expect(page.locator(".planner-inline-edit")).toHaveCount(0);
});

test("timezone overlap states unambiguous UTC starts alongside local schedules", async ({ page }) => {
  await openUtility(page,"/Lycium/utilities/timezone-overlap");
  await page.getByLabel("Meeting date (UTC)").fill("2026-12-29");
  await expect(page.locator(".timezone-window strong").first()).toHaveText(/\d{2}:00–\d{2}:00 UTC · \d+ eligible hourly start/);
});

test("subscription budget exposes remaining spend after cancellation decisions", async ({ page }) => {
  await openUtility(page,"/Lycium/utilities/subscription-budget");
  const remaining = page.locator(".subscription-summary > div").filter({hasText:"Remaining monthly cost after cuts"});
  await expect(remaining).toContainText("$21.98/mo");
  await page.locator(".subscription-row").filter({hasText:"Streaming Video"}).getByRole("button",{name:"Keep",exact:true}).click();
  await expect(remaining).toContainText("$5.99/mo");
});

test("pricing does not report acquisition figures alongside invalid primary assumptions", async ({ page }) => {
  await openUtility(page,"/Lycium/utilities/pricing-simulator");
  await page.getByLabel("Customer acquisition cost ($, optional)").fill("80");
  await expect(page.getByText("5.00 months",{exact:true})).toBeVisible();
  await page.getByLabel("Active customers").fill("");
  await expect(page.getByText("5.00 months",{exact:true})).toHaveCount(0);
  await expect(page.getByText("Enter a finite, nonnegative acquisition cost and valid pricing assumptions.")).toBeVisible();
});
