import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("GPA excludes pass and withdrawal credits from current and cumulative GPA", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/gpa-calculator");
  await page.getByLabel("Course grades (comma-separated)").fill("A, P, W, B");
  await page.getByLabel("Course credits in matching order").fill("3, 5, 3, 1");
  await expect(page.getByText("Current term GPA: 3.75", { exact: true })).toBeVisible();
  await expect(page.getByText("Graded credits included: 4", { exact: true })).toBeVisible();
  await page.getByText("Include previous cumulative GPA").click();
  await page.getByLabel("Previous cumulative GPA").fill("3.5");
  await page.getByLabel("Previously graded credits").fill("4");
  await expect(page.getByText("Cumulative GPA after this term: 3.625", { exact: true })).toBeVisible();
});
test("Weighted grade distinguishes pending from zero and projects a pending score", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/weighted-grade-calculator");
  await page.getByLabel("Category scores (%)").fill("90, -");
  await expect(page.locator(".utility-chem-result output")).toHaveText("90% on 40% of course weight");
  await page.getByLabel("Category number").selectOption("2");
  await page.getByLabel("Projected score (%)").fill("80");
  await expect(page.getByText("Projected grade with category 2 at 80%: 84%", { exact: true })).toBeVisible();
  await page.getByLabel("Category scores (%)").fill("90, 0");
  await expect(page.locator(".utility-chem-result output")).toHaveText("36%");
});
test("Final exam grade shows the achievable overall range and updates with weights", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/final-exam-grade-calculator");
  await expect(page.getByText("Attainable course grades: 68%–88%", { exact: false })).toBeVisible();
  await page.getByLabel("Current grade on completed work (%)").fill("75");
  await expect(page.getByText("Attainable course grades: 60%–80%", { exact: false })).toBeVisible();
  await page.getByLabel("Final exam weight (%)").fill("30");
  await expect(page.getByText("Attainable course grades:", { exact: false })).toHaveCount(0);
});
test("Word counter treats decimal points differently from sentence boundaries and scopes selection", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/word-counter");
  const input = page.getByLabel("Text to count");
  await input.fill("Pi is 3.14.\nMass is 1.2 kg.");
  const count = (label: string) => page.getByText(label, { exact: true }).locator("..").locator("strong");
  await expect(count("Sentences")).toHaveText("2");
  await expect(count("Words")).toHaveText("7");
  await input.press("End");
  await input.press("Shift+Home");
  await expect(page.getByText("Counting selected text", { exact: true })).toBeVisible();
  await expect(count("Words")).toHaveText("4");
  await expect(count("Sentences")).toHaveText("1");
  await input.press("ArrowRight");
  await expect(page.getByText("Counting full text", { exact: true })).toBeVisible();
  await expect(count("Words")).toHaveText("7");
});
test("Reading estimator calculates independent reading and speaking word budgets", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/reading-time-estimator");
  const budget = page.getByRole("region", { name: "Word budget" });
  await page.getByLabel("Available time (minutes)").fill("2.5");
  await expect(budget).toContainText("Reading: 550 words · Speaking: 325 words");
  await page.getByLabel("Reading rate (words/min)").fill("");
  await expect(budget).toContainText("Reading: — words · Speaking: 325 words");
});
test("Citation formatter retains the full institutional author", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/citation-formatter");
  const field = page.getByLabel(/Authors \(separate names/);
  await field.fill("org: World Health Organization");
  await expect(page.locator(".utility-chem-result output")).toContainText("World Health Organization. (1843)");
  await field.fill("org:");
  await expect(page.getByRole("alert").filter({hasText:"Enter an organization name"})).toBeVisible();
});
test("Symbol picker searches stored favorites by name and code point", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/math-symbol-picker");
  await page.getByRole("button", { name: "Add capital omega to favorites" }).click();
  await page.getByRole("button", { name: "Favorites", exact: true }).click();
  await page.getByLabel("Search symbols").fill("capital omega");
  await expect(page.getByRole("button", { name: "capital omega, Ω" })).toBeVisible();
  await page.getByLabel("Search symbols").fill("U+03A9");
  await expect(page.getByRole("button", { name: "capital omega, Ω" })).toBeVisible();
  await page.getByLabel("Search symbols").fill("alpha");
  await expect(page.getByText("No matching favorite symbols.")).toBeVisible();
});
test("Text tools restores the previous input after replacing it", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/text-tools");
  const input = page.getByLabel("Text transform input");
  await input.fill("apple\nbanana\napple");
  await page.getByRole("button", { name: "Remove duplicates" }).click();
  await page.getByRole("button", { name: "Replace input" }).click();
  await expect(input).toHaveValue("apple\nbanana");
  await page.getByRole("button", { name: "Undo replace" }).click();
  await expect(input).toHaveValue("apple\nbanana\napple");
  await expect(page.getByRole("button", { name: "Undo replace" })).toBeDisabled();
});
