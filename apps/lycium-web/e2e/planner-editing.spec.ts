import { expect, test } from "@playwright/test";

test("chore edits preserve completion and persist", async ({ page }) => {
  await page.goto("/Lycium/utilities/chore-planner", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Mark Wash dishes complete" }).click();
  await page.getByRole("button", { name: "Edit Wash dishes" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Chore name").fill("Wash pans");
  await form.getByLabel("Frequency").selectOption("Weekly");
  await form.getByRole("button", { name: "Save chore" }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Mark Wash pans incomplete" })).toHaveAttribute("aria-pressed", "true");
});

test("gift edits update budget totals and persist", async ({ page }) => {
  await page.goto("/Lycium/utilities/gift-planner", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Recipient", { exact: true }).fill("Sam");
  await page.getByLabel("Gift idea", { exact: true }).fill("Book");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Mark Book purchased" }).click();
  await page.getByRole("button", { name: "Edit Book" }).click();
  const form = page.locator(".planner-inline-edit");
  await form.getByLabel("Budget").fill("40");
  await form.getByRole("button", { name: "Save gift" }).click();
  await expect(page.getByText("$40.00", { exact: true })).toHaveCount(3);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Mark Book not purchased" })).toBeVisible();
});

test("event edits retain task status and guest RSVP", async ({ page }) => {
  await page.goto("/Lycium/utilities/event-planner", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Edit task Book room or venue" }).click();
  let form = page.locator(".planner-inline-edit");
  await form.getByLabel("Task title").fill("Reserve room");
  await form.getByRole("button", { name: "Save task" }).click();
  await page.getByRole("button", { name: "Edit guest Alex" }).click();
  form = page.locator(".planner-inline-edit");
  await form.getByLabel("Guest name").fill("Alex Rivera");
  await form.getByRole("button", { name: "Save guest" }).click();
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Edit task Reserve room" })).toBeVisible();
  await expect(page.getByLabel("Alex Rivera RSVP status")).toHaveValue("Going");
});
