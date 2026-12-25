import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { openUtility } from "./fixtures/openUtility";

test.use({ timezoneId: "America/Los_Angeles" });

test("reschedule an exam without replacing its identity, and plan from genuine upcoming dates", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T18:00:00Z"));
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-exam-countdowns-v1")) {
      const exams = Array.from({ length: 6 }, (_, n) => ({ id: `old-${n}`, title: `Old exam ${n}`, startsAt: `2026-12-1${n}T18:00:00Z`, createdAt:n }));
      exams.push({ id:"upcoming", title:"Physics", startsAt:"2026-12-29T18:00:00Z", createdAt:42 });
      localStorage.setItem("lycium-exam-countdowns-v1", JSON.stringify({ exams }));
    }
  });
  await openUtility(page, "/Lycium/utilities/exam-countdown");
  const app = page.locator(".exam-countdown");
  const agenda = app.getByRole("list", { name:"Upcoming exam timeline" });
  await expect(agenda).toContainText("Physics");
  await expect(agenda.getByRole("listitem")).toHaveCount(1);
  await expect(agenda).not.toContainText("Old exam");
  await app.getByLabel("Exam name", {exact:true}).fill("Unsubmitted draft");
  await app.getByRole("button", { name:"Edit Physics" }).click();
  await expect(app.getByLabel("Edit exam date and time")).toHaveValue("2026-12-29T10:00");
  await app.getByLabel("Edit exam date and time").fill("2026-12-27T09:30");
  await app.getByLabel("Edit exam name").fill("Physics final");
  await app.getByRole("button", {name:"Save exam"}).click();
  await expect(agenda).toContainText("Physics final");
  await expect(app.getByLabel("Exam name",{exact:true})).toHaveValue("Unsubmitted draft");
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-exam-countdowns-v1") ?? "{}").exams);
  expect(saved).toHaveLength(7);
  expect(saved[6]).toMatchObject({ id:"upcoming", createdAt:42, startsAt:"2026-12-27T17:30:00.000Z" });
  await page.reload();
  await expect(agenda).toContainText("Physics final");
  await expect.poll(()=>app.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
});

test("log a previous distraction and export the actual filtered category and period", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-25T18:00:00Z"));
  await openUtility(page, "/Lycium/utilities/distraction-log");
  await page.getByLabel("Distraction note").fill("Missed call");
  await page.getByLabel("Occurred at (optional)", {exact:true}).fill("2026-12-20T09:00");
  await page.getByRole("button", {name:"Log",exact:true}).click();
  await page.getByLabel("Distraction note").fill("Music");
  await page.getByLabel("Category", {exact:true}).selectOption("Noise");
  await page.getByRole("button", {name:"Log",exact:true}).click();
  await page.getByRole("button", {name:"Edit Missed call"}).click();
  const editor = page.locator(".planner-inline-edit");
  await editor.getByLabel("Occurred at",{exact:true}).fill("2026-12-10T09:00");
  await editor.getByRole("button", {name:"Save entry"}).click();
  await expect(page.getByText("Most common: Noise (1)")).toBeVisible();
  await page.getByRole("button", {name:"All time"}).click();
  await expect(page.locator(".distraction-ledger time").filter({hasText:/12\/10\/2026/})).toHaveAttribute("datetime","2026-12-10T17:00:00.000Z");
  await page.getByLabel("Entry category").selectOption("Phone");
  const [download] = await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Export filtered entries"}).click()]);
  const csv = await readFile((await download.path())!, "utf8");
  expect(csv).toContain("Missed call");
  expect(csv).toContain("2026-12-10T17:00:00.000Z");
  expect(csv).not.toContain("Music");
  await page.reload();
  await page.getByRole("button", {name:"All time"}).click();
  await expect(page.locator(".distraction-ledger")).toContainText("Missed call");
});

test("the selected Pomodoro task stays selected and gets completion credit", async ({page}) => {
  await page.addInitScript(() => {
    if(!localStorage.getItem("lycium-focus-state-v2")) localStorage.setItem("lycium-focus-state-v2",JSON.stringify({ durations:{focus:1,short:5,long:15},sound:false,tasks:[{id:"a",title:"Read",done:false,estimate:1,completed:0},{id:"b",title:"Review",done:false,estimate:2,completed:0}]}));
  });
  await page.clock.install({time:new Date("2026-12-25T18:00:00Z")});
  await openUtility(page, "/Lycium/utilities/pomodoro-timer");
  const app=page.getByRole("region",{name:"Focus timer"});
  await app.getByRole("button",{name:"Review",exact:true}).click();
  await expect(app.locator(".pomo-current-task")).toContainText("Review");
  await page.reload();
  await expect(app.locator(".pomo-current-task")).toContainText("Review");
  await app.getByRole("button",{name:"Start focus"}).click();
  await page.clock.fastForward(61_000);
  await expect(app.getByRole("group",{name:"Session type"}).getByRole("button",{name:"Short break"})).toHaveAttribute("aria-pressed","true");
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem("lycium-focus-state-v2")??"{}"));
  expect(stored.sessions[0].task).toBe("Review");
  expect(stored.tasks.map((task:{completed:number})=>task.completed)).toEqual([0,1]);
});

test("pause and resume a two-source ambient mix without losing the balance", async ({page}) => {
  await openUtility(page, "/Lycium/utilities/ambient-sound-mixer");
  const app=page.locator(".ambient-mixer");
  await page.evaluate(()=>window.addEventListener("lycium:ambient-levels",event=>{(window as unknown as {lastMix:unknown}).lastMix=(event as CustomEvent).detail;}));
  await app.getByRole("button",{name:"Turn on Rain"}).click();
  await app.getByRole("slider",{name:"Ocean volume"}).focus();
  await app.getByRole("slider",{name:"Ocean volume"}).press("End");
  await app.getByRole("button",{name:"Pause mix"}).click();
  await expect(app.getByRole("slider",{name:"Rain volume"})).toHaveValue("35");
  await expect(app.getByRole("slider",{name:"Ocean volume"})).toHaveValue("100");
  expect(await page.evaluate(()=>(window as unknown as {lastMix:unknown}).lastMix)).toEqual({Rain:0,Ocean:0});
  await page.reload();
  await expect(app.getByRole("button",{name:"Resume mix"})).toBeVisible();
  await page.evaluate(()=>window.addEventListener("lycium:ambient-levels",event=>{(window as unknown as {lastMix:unknown}).lastMix=(event as CustomEvent).detail;}));
  await app.getByRole("button",{name:"Resume mix"}).click();
  expect(await page.evaluate(()=>(window as unknown as {lastMix:unknown}).lastMix)).toEqual({Rain:35,Ocean:100});
  await app.getByRole("button",{name:"Stop all sounds"}).click();
  await expect(app.getByRole("slider",{name:"Ocean volume"})).toHaveValue("0");
});
