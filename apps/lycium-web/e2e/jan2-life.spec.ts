import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("goal deletion recovery preserves measurement and milestone state", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/goal-tracker");
  await page.getByLabel("Goal title").fill("Read chapters");
  await page.getByRole("button", {name:"Add goal"}).click();
  await page.getByLabel("Read chapters progress value").fill("4");
  const card = page.locator(".goal-card").filter({hasText:"Read chapters"});
  await card.locator("summary").click();
  await page.getByRole("textbox", {name:"New milestone for Read chapters"}).fill("Find textbook");
  await page.getByRole("button", {name:"Add milestone to Read chapters"}).click();
  await page.getByRole("button", {name:"Mark complete Find textbook"}).click();
  await expect(card.locator("summary")).toHaveText("Milestones · 1/1 complete");
  await page.getByRole("button", {name:"Delete Read chapters"}).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", {name:"Undo deletion of Read chapters"}).click();
  await expect(card.locator("summary")).toHaveText("Milestones · 1/1 complete");
  await expect(page.getByLabel("Read chapters progress value")).toHaveValue("4");
  await page.reload();
  await expect(card.locator("summary")).toHaveText("Milestones · 1/1 complete");
});

test("habit recovery retains a historic best streak after the run ends", async ({page}) => {
  await page.clock.install({time:new Date("2027-01-05T12:00:00")});
  await openUtility(page, "/Lycium/utilities/habit-tracker");
  await page.getByLabel("New habit").fill("Read");
  await page.getByRole("button",{name:"Add habit"}).click();
  for(const day of ["Dec 30","Dec 31","Jan 1"]) {
    await page.getByRole("button",{name:new RegExp("Mark Read .*"+day)}).click();
  }
  await page.getByText("Monthly heatmap",{exact:true}).click();
  await expect(page.locator(".habit-month-row")).toContainText("Best streak: 3d");
  await expect(page.locator(".habit-streak")).toHaveText("0d");
  await page.getByRole("button",{name:"Delete Read"}).click();
  await expect(page.locator(".habit-row")).toHaveCount(0);
  await page.getByRole("button",{name:"Undo deletion of Read"}).click();
  await expect(page.getByRole("button",{name:/Undo Read .*Jan 1/})).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(page.getByRole("button",{name:/Undo Read .*Jan 1/})).toHaveAttribute("aria-pressed","true");
});

test("grocery grouped undo restores original order even across repeated clears", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/meal-planner");
  for(const item of ["Apples","Bread","Carrots","Dates"]) {
    await page.getByLabel("Grocery item",{exact:true}).fill(item);
    await page.getByRole("button",{name:"Add",exact:true}).click();
  }
  await page.getByRole("button",{name:"Mark Apples gathered"}).click();
  await page.getByRole("button",{name:"Mark Carrots gathered"}).click();
  await page.getByRole("button",{name:"Clear gathered"}).click();
  await page.getByRole("button",{name:"Mark Bread gathered"}).click();
  await page.getByRole("button",{name:"Clear gathered"}).click();
  await page.getByRole("button",{name:"Edit Dates"}).click();
  await page.getByLabel("Grocery name").fill("Medjool dates");
  await page.getByRole("button",{name:"Save grocery"}).click();
  await page.getByRole("button",{name:"Undo clearing groceries"}).click();
  await expect(page.locator(".meal-grocery-row > span")).toHaveText(["Apples","Bread","Carrots","Medjool dates"]);
  await expect(page.getByRole("progressbar",{name:"Grocery items gathered"})).toHaveAttribute("aria-valuenow","3");
  await page.reload();
  await expect(page.locator(".meal-grocery-row > span")).toHaveText(["Apples","Bread","Carrots","Medjool dates"]);
});

test("reading list filters completion and restores full removed book progress", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/reading-tracker");
  for (const name of ["First book","Second book"]) {
    await page.getByLabel("Book title").fill(name);
    await page.getByLabel("Total pages",{exact:true}).fill("100");
    await page.getByRole("button",{name:"Add book"}).click();
  }
  await page.getByLabel("Current page for First book").fill("100");
  await page.getByLabel("Current page for Second book").fill("50");
  await page.getByRole("button",{name:"Finished",exact:true}).click();
  await expect(page.locator(".reading-tracker-book strong")).toHaveText(["First book"]);
  await page.getByRole("button",{name:"In progress",exact:true}).click();
  await expect(page.locator(".reading-tracker-book strong")).toHaveText(["Second book"]);
  await page.getByRole("button",{name:"Remove Second book"}).click();
  await page.getByRole("button",{name:"Undo removal of Second book"}).click();
  await expect(page.locator(".reading-tracker-book strong")).toHaveText(["Second book","First book"]);
  await expect(page.getByLabel("Current page for Second book")).toHaveValue("50");
  await page.reload();
  await expect(page.getByLabel("Current page for Second book")).toHaveValue("50");
});

test("journal search combines dates and text with explicit match feedback", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/daily-journal");
  for(const [date,text] of [["2026-12-30","Physics notes"],["2027-01-02","Physics review"],["2027-01-03","Chemistry review"]]) {
    await page.getByLabel("Journal date").fill(date);
    await page.getByLabel("Journal entry").fill(text);
  }
  await page.getByLabel("Search journal entries").fill("2027 physics");
  await expect(page.getByText("1 matching entry",{exact:true})).toBeVisible();
  await page.getByLabel("Recorded entries").selectOption("2027-01-02");
  await expect(page.getByLabel("Journal entry")).toHaveValue("Physics review");
  await page.getByLabel("Search journal entries").fill("nothing");
  await expect(page.getByText("0 matching entries",{exact:true})).toBeVisible();
  await expect(page.getByLabel("Recorded entries")).toBeDisabled();
  await page.getByRole("button",{name:"Clear journal search"}).click();
  await expect(page.getByLabel("Recorded entries").locator("option")).toHaveCount(4);
});

test("routine reset undo applies only to the most recent run", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/routine-builder");
  await page.getByRole("button",{name:"Mark Review today's goals complete"}).click();
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await page.getByRole("button",{name:"Mark 25m Deep Study Block complete"}).click();
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await page.getByRole("button",{name:"Undo reset"}).click();
  await expect(page.getByRole("button",{name:"Mark Review today's goals complete"})).toHaveAttribute("aria-pressed","false");
  await expect(page.getByRole("button",{name:"Mark 25m Deep Study Block incomplete"})).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(page.getByRole("button",{name:"Mark 25m Deep Study Block incomplete"})).toHaveAttribute("aria-pressed","true");
});

test("itinerary search finds confirmation notes across days and preserves full order/export", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/travel-planner");
  await page.getByLabel("Day or date").fill("Day 2");
  await page.getByLabel("Activity title").fill("Museum");
  await page.getByLabel("Location",{exact:true}).fill("Downtown");
  await page.getByLabel("Notes or confirmation number").fill("Ticket ZX92");
  await page.getByRole("button",{name:"Add Stop"}).click();
  await page.getByLabel("Search itinerary").fill("day 2 zx92");
  await expect(page.locator(".travel-stop strong")).toHaveText(["Museum"]);
  await page.getByRole("button",{name:"Move Museum up"}).click();
  await page.getByRole("button",{name:"Clear filter"}).click();
  await expect(page.locator(".travel-stop strong")).toHaveText(["Museum","Flight & Hotel Check-in"]);
  await page.getByLabel("Search itinerary").fill("no match");
  await expect(page.getByText("No stops match the search.")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button",{name:"Export itinerary"}).click();
  const exported = await download;
  expect(exported.suggestedFilename()).toBe("Spring-Break-Trip.md");
  const markdown = await readFile(await exported.path(), "utf8");
  expect(markdown).toContain("Museum");
  expect(markdown).toContain("Flight & Hotel Check-in");
  expect(markdown.indexOf("Museum")).toBeLessThan(markdown.indexOf("Flight & Hotel Check-in"));
});
