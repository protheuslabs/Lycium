import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test("distraction edits remain visible and deletion is reversible even for the last entry", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/distraction-log");
  const app = page.locator(".utility-chemistry");
  await app.getByLabel("Distraction note").fill("Phone ringing");
  await app.getByRole("button",{name:"Log",exact:true}).click();
  await app.getByRole("button",{name:"Edit Phone ringing"}).click();
  await app.getByLabel("Note",{exact:true}).fill("Phone buzzing");
  await expect(app.getByLabel("Entry category")).toBeDisabled();
  await expect(app.getByRole("button",{name:"All time"})).toBeDisabled();
  await app.getByRole("button",{name:"Save entry"}).click();
  await app.getByRole("button",{name:"Remove Phone buzzing"}).click();
  await expect(app.getByText("Phone buzzing")).toHaveCount(0);
  await app.getByRole("button",{name:"Undo removal"}).click();
  await expect(app.getByText("Phone buzzing")).toBeVisible();
  await page.reload();
  await expect(app.getByRole("button",{name:"Edit Phone buzzing"})).toBeVisible();
});

test("correct course credits and reopen a semester without inflating cumulative GPA", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/grade-tracker");
  const app = page.locator(".grade-tracker");
  await app.getByLabel("Course name",{exact:true}).fill("Physics");
  await app.getByRole("button",{name:"Add course"}).click();
  await app.getByRole("button",{name:"Edit Physics"}).click();
  await app.getByLabel("Edit course name").fill("Physics I");
  await app.getByLabel("Edit course credits").fill("4");
  await app.getByRole("button",{name:"Save course"}).click();
  await expect(app.locator("tbody tr")).toContainText("Physics I");
  await expect(app.locator("tbody tr").getByRole("cell").first()).toHaveText("4");
  await app.getByLabel("Semester name").fill("Fall");
  await app.getByRole("button",{name:"Save semester"}).click();
  await app.getByText("Fall",{exact:true}).click();
  await app.getByRole("button",{name:"Reopen Fall for editing"}).click();
  await expect(app.getByLabel("Semester name")).toHaveValue("Fall");
  await expect(app.locator("tbody tr")).toContainText("Physics I");
  await expect(app.getByLabel("Semester history")).toHaveCount(0);
  await page.reload();
  await expect(app.locator("tbody tr")).toContainText("Physics I");
  await expect(app.getByLabel("Semester history")).toHaveCount(0);
});

test("restore a mistakenly reset daily priority completion without restoring obsolete checkmarks", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/life-dashboard");
  const app = page.locator(".life-dashboard");
  await app.getByLabel("Priority 1",{exact:true}).fill("Study");
  await app.getByLabel("Complete priority 1").check();
  await app.getByRole("button",{name:"Reset completion checks"}).click();
  await expect(app.getByLabel("Complete priority 1")).not.toBeChecked();
  await app.getByRole("button",{name:"Undo reset"}).click();
  await expect(app.getByLabel("Complete priority 1")).toBeChecked();
  await app.getByRole("button",{name:"Reset completion checks"}).click();
  await app.getByLabel("Priority 1",{exact:true}).fill("Read");
  await expect(app.getByRole("button",{name:"Undo reset"})).toHaveCount(0);
  await expect(app.getByLabel("Complete priority 1")).not.toBeChecked();
});

test("delete a saved ambient preset while preserving the live mix and another preset", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/ambient-sound-mixer");
  const app = page.locator(".ambient-mixer");
  await app.getByRole("button",{name:"Turn on Rain"}).click();
  await app.getByLabel("Preset name",{exact:true}).fill("Rainy");
  await app.getByRole("button",{name:"Save",exact:true}).click();
  await app.getByRole("button",{name:"Turn on Ocean"}).click();
  await app.getByLabel("Preset name",{exact:true}).fill("Mix");
  await app.getByRole("button",{name:"Save",exact:true}).click();
  await app.getByLabel("Saved sound presets").selectOption("Rainy");
  await app.getByRole("button",{name:"Delete selected preset"}).click();
  await expect(app.getByLabel("Saved sound presets").locator("option", {hasText:"Rainy"})).toHaveCount(0);
  await expect(app.getByLabel("Rain volume")).toHaveValue("35");
  await page.reload();
  await app.getByLabel("Saved sound presets").selectOption("Mix");
  await expect(app.getByLabel("Ocean volume")).toHaveValue("35");
  await app.getByRole("button",{name:"Stop all sounds"}).click();
});

test("replace notebook title without forced text and export actual Markdown", async ({page}) => {
  await openUtility(page,"/Lycium/utilities/notebook");
  const app = page.locator(".lycium-notebook");
  await app.getByRole("button",{name:"New note"}).click();
  const title = app.getByLabel("Note title");
  await title.fill("");
  await expect(title).toHaveValue("");
  await title.fill("Physics café");
  const editor = app.locator(".tiptap");
  await editor.fill("Momentum notes");
  const downloadPromise = page.waitForEvent("download");
  await app.getByRole("button",{name:"Export note"}).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("Physics-café.md");
  expect(await readFile((await download.path())!, "utf8")).toContain("Momentum notes");
  await page.reload();
  await expect(title).toHaveValue("Physics café");
  await expect(editor).toContainText("Momentum notes");
});

test("timer ticks do not repeatedly rewrite an unchanged timer state", async ({page}) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    const counters = window as typeof window & { focusWrites:number };
    counters.focusWrites=0;
    Storage.prototype.setItem=function(key,value){if(key==="lycium-focus-state-v2")counters.focusWrites++; original.call(this,key,value);};
  });
  await openUtility(page,"/Lycium/utilities/pomodoro-timer");
  const app = page.getByRole("region",{name:"Focus timer"});
  await app.getByRole("button",{name:"Start focus"}).click();
  const getWrites=()=>page.evaluate(()=>(window as typeof window & { focusWrites:number }).focusWrites);
  const initial=await getWrites();
  expect(initial).toBeGreaterThan(0);
  await expect(app.getByRole("timer")).not.toHaveText("25:00");
  expect(await getWrites()).toBe(initial);
  await app.getByRole("button",{name:"Pause",exact:true}).click();
  expect(await getWrites()).toBe(initial+1);
});
