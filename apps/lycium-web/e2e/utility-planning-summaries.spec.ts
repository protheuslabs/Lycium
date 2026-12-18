import { expect, test } from "@playwright/test";

const summaries = [
  ["checklist-builder", "Open checklist items"], ["packing-list", "Still to pack"],
  ["expense-splitter", "Settlement transfers"], ["priority-matrix", "Priority action list"],
  ["schedule-poll", "Leading time slots"], ["daily-journal", "Journal activity"],
  ["meeting-planner", "Timed agenda"], ["chore-planner", "Remaining chores"],
  ["gift-planner", "Unpurchased gifts"], ["home-maintenance", "Maintenance due dates"],
  ["reading-tracker", "Reading remaining"], ["sleep-planner", "Sleep schedule options"],
  ["meal-planner", "Unplanned meal days"], ["travel-planner", "Itinerary by day"],
  ["weekly-budget", "Weekly budget summary"], ["time-tracker", "Time by project"],
  ["goal-tracker", "Remaining goal milestones"], ["habit-tracker", "Habit streaks"],
  ["grade-tracker", "Current term credits"], ["exam-countdown", "Upcoming exams"],
] as const;

for (const [route, title] of summaries) {
  test(`${route} opens its planning summary`, async ({ page }) => {
    await page.goto(`/Lycium/utilities/${route}`);
    const snapshot = page.locator(".utility-snapshot");
    await expect(snapshot.locator("summary")).toContainText(title);
    await snapshot.locator("summary").click();
    await expect(snapshot.getByRole("button", { name: "Copy summary" })).toBeVisible();
    await expect(snapshot.getByRole("button", { name: "Download summary" })).toBeVisible();
  });
}

test("weekly budget summary downloads current values", async ({ page }) => {
  await page.goto("/Lycium/utilities/weekly-budget");
  const snapshot = page.locator(".utility-snapshot");
  await snapshot.locator("summary").click();
  await expect(snapshot).toContainText("Remaining after savings");
  const download = page.waitForEvent("download");
  await snapshot.getByRole("button", { name: "Download summary" }).click();
  expect((await download).suggestedFilename()).toBe("weekly-budget-summary.txt");
});
