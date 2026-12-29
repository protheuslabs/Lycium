import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("reading progress stays whole and uses the remaining calendar dates", async ({ page }) => {
  const tomorrow = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate()+1); return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-"); });
  await openUtility(page, "/Lycium/utilities/reading-tracker");
  await page.getByLabel("Book title").fill("Reading test");
  await page.getByLabel("Total pages", {exact:true}).fill("100");
  await page.getByLabel("Target finish date").fill(tomorrow);
  await page.getByRole("button", {name:"Add book"}).click();
  const input = page.getByLabel("Current page for Reading test");
  await input.fill("10");
  await expect(page.getByText("45 pages/day to finish by", {exact:false})).toBeVisible();
  await input.fill("1.5");
  await expect(input).toHaveValue("10");
  await input.fill("");
  await expect(input).toHaveValue("10");
  await input.fill("0");
  await expect(input).toHaveValue("0");
});

test("unfinished goal cannot claim 100 percent or be erased by clearing input", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/goal-tracker");
  await page.getByLabel("Goal title").fill("Measure progress");
  await page.getByLabel("Goal target").fill("1000");
  await page.getByRole("button", {name:"Add goal"}).click();
  const input = page.getByLabel("Measure progress progress value");
  await input.fill("999");
  await expect(page.getByRole("progressbar", {name:"Measure progress progress"})).toHaveAttribute("value","99");
  await input.fill("");
  await expect(input).toHaveValue("999");
  await input.fill("0");
  await expect(input).toHaveValue("0");
});

test("travel removal can be undone and Unicode trip filename remains usable", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/travel-planner");
  await page.getByLabel("Trip name").fill("東京");
  await page.getByLabel("Activity title").fill("Museum");
  await page.getByRole("button", {name:"Add Stop"}).click();
  await page.getByRole("button", {name:"Remove Flight & Hotel Check-in"}).click();
  await expect(page.locator(".travel-stop strong")).toHaveText(["Museum"]);
  await page.getByRole("button", {name:"Undo removal of Flight & Hotel Check-in"}).click();
  await expect(page.locator(".travel-stop strong")).toHaveText(["Flight & Hotel Check-in", "Museum"]);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button",{name:"Export itinerary"}).click();
  expect((await downloading).suggestedFilename()).toBe("東京.md");
});

test("routine reset undo preserves subsequent checkoffs", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/routine-builder");
  await page.getByRole("button",{name:"Mark Review today's goals complete"}).click();
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await page.getByRole("button",{name:"Mark 25m Deep Study Block complete"}).click();
  await page.getByRole("button",{name:"Undo reset"}).click();
  await expect(page.getByRole("button",{name:"Mark Review today's goals incomplete"})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("button",{name:"Mark 25m Deep Study Block incomplete"})).toHaveAttribute("aria-pressed","true");
});

test("grocery undo restores position and gathered state", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/meal-planner");
  for (const item of ["Apples", "Bread"]) {
    await page.getByRole("textbox",{name:"Grocery item",exact:true}).fill(item);
    await page.getByRole("button",{name:"Add",exact:true}).click();
  }
  await page.getByRole("button",{name:"Mark Apples gathered"}).click();
  await page.getByRole("button",{name:"Remove Apples"}).click();
  await page.getByRole("button",{name:"Undo removal of Apples"}).click();
  await expect(page.locator(".meal-grocery-row > span")).toHaveText(["Apples","Bread"]);
  await expect(page.getByRole("button",{name:"Mark Apples not gathered"})).toHaveAttribute("aria-pressed","true");
  await page.reload();
  await expect(page.getByRole("button",{name:"Mark Apples not gathered"})).toHaveAttribute("aria-pressed","true");
});
