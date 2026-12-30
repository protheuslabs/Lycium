import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("weekly budget preserves intentionally blank income and goal on reload", async ({ page }) => {
  await page.goto("/Lycium/utilities/weekly-budget");
  const income = page.getByLabel("Weekly Income ($)", { exact: true });
  const goal = page.getByLabel("Savings Goal ($)", { exact: true });
  await income.fill("");
  await goal.fill("");
  await expect(page.getByRole("button", { name: "Export CSV" })).toBeDisabled();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("lycium-weekly-budget-v1") ?? "{}").savingsGoal)).toBe("");
  await page.reload();
  await expect(income).toHaveValue("");
  await expect(goal).toHaveValue("");
  await expect(page.getByRole("button", { name: "Export CSV" })).toBeDisabled();
});

test("proposal prevents unnamed deliverables from exporting", async ({ page }) => {
  await page.goto("/Lycium/utilities/proposal-builder");
  const field = page.getByLabel("Deliverable", { exact: true }).nth(1);
  await field.fill("");
  await expect(page.getByRole("button", { name: "Download", exact: true })).toBeDisabled();
  await field.fill("Consulting");
  await expect(page.getByRole("button", { name: "Download", exact: true })).toBeEnabled();
});

test("SOP undo restores step text, order and completion", async ({ page }) => {
  await page.goto("/Lycium/utilities/sop-builder");
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Remove step 1", exact: true }).click();
  await page.getByRole("button", { name: "Undo removed step" }).click();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await expect(page.getByLabel("Edit step 1")).toHaveValue("Run TypeScript & unit tests");
});

test("scenario downloads the weighted estimate, range and loss probability", async ({ page }) => {
  await page.goto("/Lycium/utilities/scenario-planner");
  const promise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download summary" }).click();
  const download = await promise;
  const content = await readFile((await download.path())!, "utf8");
  expect(content).toContain("Weighted outcome: 77250");
  expect(content).toContain("Possible range: 30000 to 120000");
  expect(content).toContain("Probability of loss: 0.0%");
});

test("workload commitment rename retains scheduled day and hours after reload", async ({ page }) => {
  await page.goto("/Lycium/utilities/workload-planner");
  await page.getByRole("button", { name: "Rename Classes & Labs" }).click();
  await page.getByLabel("Edit commitment name").fill("Chemistry Lab");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByLabel("Hours for Chemistry Lab")).toHaveValue("5");
  await expect(page.getByLabel("Day for Chemistry Lab")).toHaveValue("Mon");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("lycium_workload_planner_v1") ?? "{}").items?.[0]?.title)).toBe("Chemistry Lab");
  await page.reload();
  await expect(page.getByLabel("Hours for Chemistry Lab")).toHaveValue("5");
});

test("priority matrix restores deleted completed task in its quadrant", async ({ page }) => {
  await page.goto("/Lycium/utilities/priority-matrix");
  await page.getByLabel("New priority task").fill("Write draft");
  await page.getByLabel("Quadrant", { exact: true }).selectOption("schedule");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("button", { name: "Toggle Write draft" }).click();
  await page.getByRole("button", { name: "Delete Write draft" }).click();
  await page.getByRole("button", { name: "Undo delete" }).click();
  await expect(page.getByRole("button", { name: "Toggle Write draft" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Move Write draft to quadrant")).toHaveValue("schedule");
});

test("recipe shopping list preserves text and undo restores recipe", async ({ page }) => {
  await page.goto("/Lycium/utilities/recipe-studio");
  const promise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ingredients for Quick Garlic Pasta" }).click();
  const download = await promise;
  const content = await readFile((await download.path())!, "utf8");
  expect(content).toContain("Quick Garlic Pasta · 2 servings");
  expect(content).toContain("200g spaghetti");
  expect(content).toContain("3 cloves garlic");
  await page.getByRole("button", { name: "Remove Quick Garlic Pasta" }).click();
  await expect(page.getByRole("heading", { name: "Quick Garlic Pasta" })).toHaveCount(0);
  await page.getByRole("button", { name: "Undo removed recipe" }).click();
  await expect(page.getByRole("heading", { name: "Quick Garlic Pasta" })).toBeVisible();
});
