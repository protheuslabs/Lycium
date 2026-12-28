import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("syllabus blocks malformed selected dates and exports valid calendar events", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/syllabus-extractor");
  await page.getByLabel("Paste syllabus schedule lines").fill("2027-01-15 Exam, part 1; review");
  const date = page.getByLabel("Date for Exam, part 1; review");
  await expect(date).toHaveValue("2027-01-15");
  await date.fill("");
  await expect(page.locator("main [role=alert]:not(#__next-route-announcer__)")).toContainText("valid date and title");
  await expect(page.getByRole("button",{name:"Export .ics (1)"})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Add to Academic Planner"})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Add Exams to Countdown"})).toBeDisabled();
  await date.fill("2027-01-16");
  const [download] = await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Export .ics (1)"}).click()]);
  const ics = await readFile((await download.path())!,"utf8");
  expect(ics).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
  expect(ics).toContain("DTSTART;VALUE=DATE:20270116");
  expect(ics).toContain("Exam\\, part 1\\; review");
});

test("subtitle editor preserves timing-only and in-progress cue drafts", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/subtitle-editor");
  const studio = page.getByRole("region",{name:"Subtitle Editor workspace"});
  await studio.getByLabel("Import .SRT (adds cues)").setInputFiles({name:"example.srt",mimeType:"application/x-subrip",buffer:Buffer.from("1\n00:00:01,000 --> 00:00:02,000\nFirst\n\n2\n00:00:03,000 --> 00:00:04,000\nSecond\n")});
  await expect(studio.getByRole("status")).toHaveText("Imported 2 cues.");
  await studio.getByLabel("Start time").fill("00:00:05,000");
  await expect(studio.getByRole("button",{name:"Download .SRT"})).toBeDisabled();
  await expect(studio.getByRole("button",{name:"Edit cue 1"})).toBeDisabled();
  await studio.getByRole("button",{name:"Discard draft"}).click();
  await studio.getByRole("button",{name:"Edit cue 1"}).click();
  await studio.getByLabel("Subtitle text").fill("First revised");
  await expect(studio.getByRole("button",{name:"Edit cue 2"})).toBeDisabled();
  await expect(studio.getByRole("button",{name:"Remove cue 1"})).toBeDisabled();
  await studio.getByRole("button",{name:"Save cue"}).click();
  await expect(studio.getByRole("listitem").first()).toContainText("First revised");
});

test("terminal retains unsubmitted command while recalling history and returns focus after running", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/terminal-trainer");
  const input = page.getByLabel("Terminal command");
  await page.getByRole("button",{name:"cat notes.txt",exact:true}).click();
  await expect(input).toBeFocused();
  await input.fill("echo unfinished");
  await input.press("ArrowUp");
  await expect(input).toHaveValue("cat notes.txt");
  await input.press("ArrowDown");
  await expect(input).toHaveValue("echo unfinished");
  await input.press("ArrowDown");
  await expect(input).toHaveValue("echo unfinished");
  await page.getByRole("button",{name:"Run",exact:true}).click();
  await expect(input).toBeFocused();
  await expect(page.getByRole("log")).toContainText("unfinished");
});

test("snippet library repeated conflicting import is idempotent and deletion is recoverable", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/text-expander");
  const upload = page.getByLabel("Import snippet JSON");
  const file = {name:"snippets.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify([{shortcut:";email",title:"Custom snippet",body:"Body"}]))};
  await upload.setInputFiles(file);
  await expect(page.getByText("Imported 1 snippets; existing snippets were preserved.")).toBeVisible();
  await upload.setInputFiles(file);
  await expect(page.getByText("Imported 0 snippets; existing snippets were preserved.")).toBeVisible();
  await expect(page.locator(".text-expander-card").filter({hasText:"Custom snippet"})).toHaveCount(1);
  await page.getByRole("button",{name:"Delete Custom snippet"}).click();
  await expect(page.locator(".text-expander-card").filter({hasText:"Custom snippet"})).toHaveCount(0);
  await page.getByRole("button",{name:"Undo delete Custom snippet"}).click();
  await expect(page.locator(".text-expander-card").filter({hasText:"Custom snippet"})).toContainText(";email2");
  await page.reload();
  await expect(page.locator(".text-expander-card").filter({hasText:"Custom snippet"})).toContainText("Body");
});
