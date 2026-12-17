import { expect, test } from "@playwright/test";

test("goals can be revised without losing progress", async ({ page }) => {
  await page.goto("/Lycium/utilities/goal-tracker");
  const tracker = page.getByRole("region", { name: "Goal Tracker" });
  await tracker.getByLabel("Goal title").fill("Read chapters");
  await tracker.getByRole("button", { name: "Add goal" }).click();
  await tracker.getByLabel("Read chapters progress value").fill("3");
  await tracker.getByRole("button", { name: "Edit Read chapters" }).click();
  const editor = tracker.locator("form.study-tracker-edit");
  await editor.getByLabel("Goal title").fill("Read chapters weekly");
  await editor.getByLabel("Target").fill("6");
  await editor.getByRole("button", { name: "Save goal" }).click();
  await expect(tracker.getByLabel("Read chapters weekly progress value")).toHaveValue("3");
  await page.reload();
  await expect(tracker.getByLabel("Read chapters weekly progress value")).toHaveValue("3");
});

test("habits can be renamed without losing check-ins", async ({ page }) => {
  await page.goto("/Lycium/utilities/habit-tracker");
  const tracker = page.getByRole("region", { name: "Habit Tracker" });
  await tracker.getByLabel("New habit").fill("Read");
  await tracker.getByRole("button", { name: "Add habit" }).click();
  const check = tracker.getByRole("button", { name: /^Mark Read / }).last();
  await check.click();
  await tracker.getByRole("button", { name: "Edit Read" }).click();
  await tracker.getByLabel("Habit name").fill("Read notes");
  await tracker.getByRole("button", { name: "Save habit" }).click();
  await expect(tracker.getByRole("button", { name: /^Undo Read notes / })).toHaveCount(1);
  await page.reload();
  await expect(tracker.getByRole("button", { name: /^Undo Read notes / })).toHaveCount(1);
});

test("time sessions can be corrected and restored", async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("lycium-time-tracker-v1")) localStorage.setItem("lycium-time-tracker-v1", JSON.stringify([
      { id: "sample", activity: "Read", project: "Study", seconds: 1800, endedAt: new Date().toISOString() },
    ]));
  });
  await page.goto("/Lycium/utilities/time-tracker");
  await page.getByRole("button", { name: "Edit Read" }).click();
  const editor = page.locator("form.study-tracker-edit");
  await editor.getByLabel("Activity").fill("Read notes");
  await editor.getByLabel("Duration in seconds").fill("1200");
  await editor.getByRole("button", { name: "Save session" }).click();
  await expect(page.getByText("00:20:00", { exact: true }).last()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Edit Read notes" })).toBeVisible();
});
