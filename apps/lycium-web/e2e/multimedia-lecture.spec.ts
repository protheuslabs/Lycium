import { expect, test } from "@playwright/test";
import demoCourse from "../src/courseData/persistentDemoCourse.json" with { type: "json" };

const courseKey = "local-multimedia-lecture";
const lectureSlug = `${demoCourse.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${courseKey}`;

test("lecture presentation, transcript, embedded table, and utility shortcut render responsively", async ({ page }, testInfo) => {
  await page.addInitScript(({ data, key }) => {
    localStorage.setItem("lycium-local-course-drafts", JSON.stringify([{ key, title: data.title, data, source: "local", status: "draft" }]));
  }, { data: demoCourse, key: courseKey });
  await page.goto(`/Lycium/courses/${lectureSlug}`);
  await page.getByRole("button", { name: "Start course" }).click();
  const sectionLink = page.locator("button.sidebar-section-button").filter({ hasText: "Introductory average atomic mass" });
  if (!(await sectionLink.isVisible())) await page.getByRole("button", { name: "Course outline" }).click();
  await sectionLink.click();
  const lecture = page.getByRole("region", { name: "Average atomic mass: a worked visual lecture presentation" });
  await expect(lecture).toBeVisible();
  await expect(lecture.getByRole("navigation", { name: "Lecture slide navigation" })).toBeVisible();
  await expect(lecture.getByRole("heading", { name: "Atomic mass is an isotope-weighted mean" })).toBeVisible();
  await expect(lecture.getByLabel(/Transcript for Atomic mass/)).toContainText("Average atomic mass describes the sample");
  await expect(page.getByRole("grid", { name: "Periodic table of elements" }).getByLabel("Chlorine, atomic number 17")).toBeVisible();
  await lecture.getByRole("heading", { name: /Average atomic mass: a worked visual lecture/ }).click();
  await page.screenshot({ path: testInfo.outputPath(`multimedia-lecture-${testInfo.project.name}.png`) });
  await lecture.getByRole("button", { name: "Next slide" }).click();
  await expect(lecture.getByLabel(/Transcript for Learning goals/)).toContainText("calculate an isotope-weighted mean");
  await lecture.getByRole("button", { name: "Quick Tools" }).click();
  await expect(page.getByRole("dialog", { name: "Quick Tools" })).toBeVisible();
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }));
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport + 1);
});
