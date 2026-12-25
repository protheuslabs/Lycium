import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("habit history restores an older check-in while keeping current streaks", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/habit-tracker");
  await page.getByLabel("New habit").fill("Read notes");
  await page.getByRole("button", { name: "Add habit" }).click();
  const older = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 7); return d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" }); });
  await page.getByRole("button", { name: "Previous 7 days" }).click();
  await page.getByRole("button", { name: `Mark Read notes ${older}` }).click();
  await expect(page.getByLabel("Check-ins in visible range")).toHaveText("1/7");
  await expect.poll(() => page.locator(".habit-tracker").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await expect(page.getByLabel("Check-ins in visible range")).toHaveText("0/7");
  await expect(page.locator(".habit-streak")).toHaveText("0d");
  await page.reload();
  await page.getByRole("button", { name: "Previous 7 days" }).click();
  await expect(page.getByRole("button", { name: `Undo Read notes ${older}` })).toHaveAttribute("aria-pressed", "true");
});

test("goal status filters separate achieved goals from live work without deleting them", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/goal-tracker");
  for (const title of ["Finish review", "Read chapter"]) {
    await page.getByLabel("Goal title").fill(title);
    await page.getByRole("button", { name: "Add goal" }).click();
  }
  await page.getByLabel("Finish review progress value").fill("10");
  const filters = page.getByRole("group", { name: "Filter goals by status" });
  await filters.getByRole("button", { name: "Active" }).click();
  await expect(page.getByRole("heading", { name: "Read chapter" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Finish review" })).toHaveCount(0);
  await filters.getByRole("button", { name: "Complete", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Finish review" })).toBeVisible();
  await page.getByLabel("Finish review progress value").fill("5");
  await expect(page.getByText("No complete goals.")).toBeVisible();
  await filters.getByRole("button", { name: "Active" }).click();
  await expect(page.getByLabel("Finish review progress value")).toHaveValue("5");
});

test("event tentative RSVP is distinct, filterable, saved and exported", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/event-planner");
  await page.getByLabel("Sam RSVP status").selectOption("Maybe");
  await page.getByLabel("Filter by RSVP").selectOption("Maybe");
  await expect(page.getByLabel("Alex RSVP status")).toHaveCount(0);
  await expect(page.locator(".event-snapshot")).toContainText("1 going · 1 maybe");
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export event plan" }).click();
  const downloaded = await pending;
  const stream = await downloaded.createReadStream();
  const chunks: Uint8Array[] = [];
  for await (const chunk of stream) chunks.push(chunk);
  expect(Buffer.concat(chunks).toString("utf8")).toContain("Sam — Maybe");
  await page.reload();
  await expect(page.getByLabel("Sam RSVP status")).toHaveValue("Maybe");
});

test("due-now maintenance lists overdue and today's tasks in urgency order", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("lycium_home_maintenance_v1")) return;
    const d = new Date(); const key = (offset: number) => { const copy=new Date(d); copy.setDate(copy.getDate()+offset); return [copy.getFullYear(),String(copy.getMonth()+1).padStart(2,"0"),String(copy.getDate()).padStart(2,"0")].join("-"); };
    localStorage.setItem("lycium_home_maintenance_v1", JSON.stringify([
      {id:"new",name:"Upcoming",intervalDays:7,lastDone:key(0)},
      {id:"today",name:"Today due",intervalDays:1,lastDone:key(-1)},
      {id:"overdue",name:"Overdue",intervalDays:1,lastDone:key(-7)},
    ]));
  });
  await openUtility(page, "/Lycium/utilities/home-maintenance");
  await page.getByRole("button", { name: "Due now" }).click();
  await expect(page.locator(".maintenance-task-info strong")).toHaveText(["Overdue", "Today due"]);
  await page.locator(".maintenance-row").filter({ hasText: "Overdue" }).getByRole("button", {name:"Mark Done Today"}).click();
  await expect(page.locator(".maintenance-task-info strong")).toHaveText(["Today due"]);
  await page.getByRole("button", { name: "Upcoming", exact: true }).click();
  await expect(page.locator(".maintenance-task-info strong")).toHaveText(["Overdue", "Upcoming"]);
});

test("resetting visible chores leaves hidden cadence and search matches completed", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/chore-planner");
  await page.getByRole("button", { name: "Mark Wash dishes complete" }).click();
  await page.getByRole("button", { name: "Mark Do laundry complete" }).click();
  await page.getByRole("button", { name: "Daily · 1" }).click();
  await page.getByRole("button", { name: "Reset visible completed" }).click();
  await page.getByRole("button", { name: "Weekly · 1" }).click();
  await expect(page.getByRole("button", { name: "Mark Do laundry incomplete" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "All · 2" }).click();
  await expect(page.getByRole("button", { name: "Mark Wash dishes complete" })).toHaveAttribute("aria-pressed", "false");
  await page.getByLabel("Chores search").fill("dishes");
  await expect(page.getByRole("button", { name:"Reset visible completed" })).toBeDisabled();
});

test("journal imports missing backup dates, preserving edited dates and rejecting malformed input", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/daily-journal");
  const entry = page.getByRole("textbox", { name: "Journal entry" });
  await page.getByLabel("Journal date").fill("2026-12-24");
  await entry.fill("Newest local entry");
  const input = page.getByLabel("Import journal backup (JSON, max 2 MB)");
  await input.setInputFiles({ name:"backup.json",mimeType:"application/json",buffer:Buffer.from('{"2026-12-24":"Older copy","2026-12-23":"Restored entry"}') });
  await expect(page.getByText("1 new entry · 1 existing date kept")).toBeVisible();
  await expect.poll(() => page.locator(".daily-journal-workspace").evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  await page.getByRole("button", {name:"Import missing dates"}).click();
  await expect(entry).toHaveValue("Newest local entry");
  await page.getByLabel("Recorded entries").selectOption("2026-12-23");
  await expect(entry).toHaveValue("Restored entry");
  await input.setInputFiles({name:"bad.json",mimeType:"application/json",buffer:Buffer.from('{"2026-02-30":"Bad"}')});
  await expect(page.locator(".daily-journal-workspace").getByRole("alert")).toContainText("invalid date");
  await page.reload();
  await page.getByLabel("Recorded entries").selectOption("2026-12-23");
  await expect(entry).toHaveValue("Restored entry");
});
