import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Preview only: the course remains pinned to revision 2. Substitute the
// candidate at that request boundary without publishing it or changing data.
test("review candidate renders and restores the native worked example", async ({ page }) => {
  const candidate = JSON.parse(readFileSync(resolve("../../docs/course-production/drafts/average-atomic-mass-revision-3.json"), "utf8"));
  await page.route("**/chemistry-average-atomic-mass-v1/2.json", route =>
    route.fulfill({ json: { ...candidate, revision: 2 }, contentType: "application/json" }));
  await page.goto("/Lycium/courses/general-chemistry-i-atomic-identity-periodicity-and-reaction-stoichiometry-general-chemistry-artifact-production-sample");
  await page.getByRole("button", { name: "Start course" }).click();
  const section = page.getByRole("button", { name: /1\.4 Average atomic mass/ });
  if (!(await section.isVisible())) await page.getByRole("button", { name: "Course outline", exact: true }).click();
  await section.click();
  const lecture = page.frameLocator('iframe[title="Lecture: Average atomic mass as a weighted mean"]');
  await expect(lecture.getByRole("heading", { name: "Average atomic mass: a worked visual lecture" })).toBeVisible();
  await lecture.getByLabel("Choose chapter").selectOption({ label: "8. Multiply each mass by its fraction" });
  const board = lecture.frameLocator('iframe[title="Embedded Blackboard"]');
  await expect(board.getByText(/34\.96885 u × 0\.7576/)).toBeVisible();
  await lecture.getByRole("button", { name: "Show transcript" }).click();
  const sentences = lecture.getByRole("list", { name: "Lecture sentences" }).getByRole("button");
  await sentences.filter({ hasText: /Keep extra digits/ }).click();
  await expect(board.getByText(/Add the contributions/)).toBeVisible();
  await sentences.nth(0).click();
  await expect(board.getByText(/Add the contributions/)).toHaveCount(0);
  const dimensions = await page.evaluate(() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]);
  expect(dimensions[1]).toBeLessThanOrEqual(dimensions[0] + 1);
});
