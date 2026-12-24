import { expect, test } from "@playwright/test";

test("expense settlement validates the tax rate and rounds half-cent totals consistently with CSV", async ({ page }) => {
  await page.goto("/Lycium/utilities/expense-splitter");
  const tool = page.locator(".utility-chemistry").filter({ has: page.getByLabel("Expense description") });
  await expect(tool.getByRole("button", { name: "Clear selection" })).toBeEnabled();
  await tool.getByLabel("Expense description").fill("Small fee");
  await tool.getByLabel("Expense amount").fill("1");
  await tool.getByLabel("Tax or tip percent").fill("not a rate");
  await tool.getByRole("button", { name: "Add expense" }).click();
  await expect(tool.getByRole("alert")).toContainText("tax or tip percentage");
  await expect(tool.locator(".expense-ledger")).not.toContainText("Small fee");
  await tool.getByLabel("Tax or tip percent").fill("0.5");
  await tool.getByRole("button", { name: "Add expense" }).click();
  await expect(tool.locator(".expense-total-card")).toContainText("$89.51");
  const download = page.waitForEvent("download");
  await tool.getByRole("button", { name: "Export CSV" }).click();
  const file = await download;
  const stream = await file.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  expect(Buffer.concat(chunks).toString("utf8")).toContain('"Small fee","Alex","1.00","0.5","1.01"');
  await page.reload();
  await expect(tool.locator(".expense-total-card")).toContainText("$89.51");
});

test("grade tracker handles blank-looking course and semester names without losing data", async ({ page }) => {
  await page.goto("/Lycium/utilities/grade-tracker");
  const tracker = page.locator(".utility-page-workspace").getByRole("region", { name: "Grade Tracker", exact: true });
  await expect(tracker).toHaveCount(1);
  await expect(tracker).toHaveAttribute("aria-busy", "false");
  await tracker.getByLabel("Course name").fill("   ");
  await tracker.getByRole("button", { name: "Add course" }).click();
  await expect(tracker.getByRole("alert")).toContainText("course name");
  await tracker.getByLabel("Course name").fill("Chemistry");
  await tracker.getByRole("button", { name: "Add course" }).click();
  await expect(tracker.getByRole("row", { name: /Chemistry/ })).toBeVisible();
  await tracker.getByLabel("Semester name").fill("   ");
  await tracker.getByRole("button", { name: "Save semester" }).click();
  await expect(tracker.getByRole("alert")).toContainText("semester name");
  await expect(tracker.getByRole("row", { name: /Chemistry/ })).toBeVisible();
  await tracker.getByLabel("Semester name").fill("Winter 2026");
  await tracker.getByRole("button", { name: "Save semester" }).click();
  await page.reload();
  await expect(tracker.getByRole("region", { name: "Semester history" })).toContainText("Winter 2026");
});

test("timezone overlap excludes a fractional-offset start after the local availability end", async ({ page }) => {
  await page.goto("/Lycium/utilities/timezone-overlap");
  const tool = page.locator(".utility-chemistry").filter({ has: page.getByLabel("Meeting date (UTC)") });
  await tool.getByLabel("Meeting date (UTC)").fill("2026-12-24");
  const members = tool.locator(".timezone-participant");
  await members.nth(0).getByLabel(/Timezone for/).fill("Asia/Kolkata");
  await members.nth(1).getByLabel(/Timezone for/).fill("Asia/Kolkata");
  await members.nth(2).getByLabel(/Timezone for/).fill("Asia/Kolkata");
  await tool.getByRole("button", { name: "Set all to 9–5" }).click();
  const table = tool.getByRole("region", { name: "Local time comparison table" });
  await expect(table.getByRole("row", { name: /^11:00/ })).toHaveClass("is-true");
  await expect(table.getByRole("row", { name: /^12:00/ })).not.toHaveClass("is-true");
  await expect(tool.getByRole("region", { name: "Mutual availability results" })).toContainText("8 eligible hourly start time(s)");
});
