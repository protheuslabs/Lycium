import { expect, test } from "@playwright/test";

test("family item edits retain completion", async ({ page }) => {
  await page.goto("/Lycium/utilities/family-organizer", { waitUntil: "domcontentloaded" });
  const row = page.locator(".utility-list-row").filter({ hasText: "Grocery run" });
  await row.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Edit Grocery run" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Title").fill("Market run");
  await form.getByRole("button", { name: "Save item" }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".utility-list-row").filter({ hasText: "Market run" }).getByRole("checkbox")).toBeChecked();
});

test("contact edits persist", async ({ page }) => {
  await page.goto("/Lycium/utilities/relationship-manager", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Edit Jordan" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Notes").fill("Discuss project");
  await form.getByRole("button", { name: "Save contact" }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByText(/Discuss project/)).toBeVisible();
});

test("grocery clearing can be undone", async ({ page }) => {
  await page.goto("/Lycium/utilities/meal-planner", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Grocery item").fill("Rice");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Mark Rice gathered" }).click();
  await page.getByRole("button", { name: "Clear gathered" }).click();
  await page.getByRole("button", { name: "Undo clearing groceries" }).click();
  await expect(page.getByRole("button", { name: "Mark Rice not gathered" })).toHaveAttribute("aria-pressed", "true");
});

test("routine step edits update duration", async ({ page }) => {
  await page.goto("/Lycium/utilities/routine-builder", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Edit Review today's goals" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Minutes").fill("10");
  await form.getByRole("button", { name: "Save step" }).click();
  await expect(page.getByText("35 min", { exact: true })).toBeVisible();
});

test("poll time edits retain votes", async ({ page }) => {
  await page.goto("/Lycium/utilities/schedule-poll", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Edit Tue 3:00 PM" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Time option").fill("Tue 4:00 PM");
  await form.getByRole("button", { name: "Save time" }).click();
  await expect(page.locator(".poll-option").filter({ hasText: "Tue 4:00 PM" })).toContainText("Alex, Sam");
});

test("inventory correction updates total", async ({ page }) => {
  await page.goto("/Lycium/utilities/personal-inventory", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Item name").fill("Laptop");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Edit Laptop" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Value").fill("500");
  await form.getByRole("button", { name: "Save item" }).click();
  await expect(page.locator(".inventory-summary")).toContainText("$500.00");
});

test("timezone availability preset updates all members", async ({ page }) => {
  await page.goto("/Lycium/utilities/timezone-overlap", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Set all to 9–5" }).click();
  for (const input of await page.getByLabel(/Availability end hour for/).all()) await expect(input).toHaveValue("17");
});

test("expense split selection can be cleared and restored", async ({ page }) => {
  await page.goto("/Lycium/utilities/expense-splitter", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Select everyone" }).click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
});

test("journal jumps to a recorded entry", async ({ page }) => {
  await page.goto("/Lycium/utilities/daily-journal", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Journal date").fill("2026-01-12");
  await page.getByLabel("Journal entry").fill("Study notes");
  await page.getByRole("button", { name: "Today", exact: true }).click();
  await page.getByLabel("Recorded entries").selectOption("2026-01-12");
  await expect(page.getByLabel("Journal entry")).toHaveValue("Study notes");
});

test("meeting agenda edits update duration", async ({ page }) => {
  await page.goto("/Lycium/utilities/meeting-planner", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Edit Review last week's action items" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Minutes").fill("20");
  await form.getByRole("button", { name: "Save topic" }).click();
  await expect(page.getByText("Total agenda duration: 45 min")).toBeVisible();
});
