import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("Final exam calculator rounds a fractional minimum up, not down", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/final-exam-grade-calculator");
  const tool = page.locator(".utility-page-workspace");
  const current = tool.getByLabel("Current grade on completed work (%)");
  await current.fill("90.2495");
  await expect(tool.getByText("89.01% needed", { exact: true })).toBeVisible();
  await expect(tool.getByRole("rowheader", { name: "90% course grade" }).locator("..").getByRole("cell")).toHaveText("89.01%");
  await current.fill("90");
  await expect(tool.getByText("90% needed", { exact: true })).toBeVisible();
});

test("GPA projection uses the same credit delimiters as the term GPA", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/gpa-calculator");
  const tool = page.locator(".utility-page-workspace");
  await tool.getByText("Include previous cumulative GPA").click();
  await tool.getByLabel("Previous cumulative GPA").fill("3.5");
  await tool.getByLabel("Previously graded credits").fill("30");
  const credits = tool.getByLabel("Course credits in matching order");
  for (const input of ["3, 4, 3", "3 4 3", "3; 4; 3"]) {
    await credits.fill(input);
    await expect(tool.getByText("Current term GPA: 3.63", { exact: true })).toBeVisible();
    await expect(tool.getByText("Cumulative GPA after this term: 3.533", { exact: true })).toBeVisible();
  }
});
