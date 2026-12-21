import { openCourseOutline } from "./fixtures/siteNavigation";
import { preparePage } from "./catalog-fixtures";
import { expect,test } from "@playwright/test";
import { firstUsableCourseCard,seedReadyForReviewCourse } from "./catalog-fixtures";

test.beforeEach(preparePage);

test("forked courses expose stable edit-mode controls", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seedReadyForReviewCourse(page);
  await page.goto("/Lycium/catalog");
  await page.getByRole("searchbox", { name: "Search courses" }).fill("E2E Published Course");

  const firstCourse = firstUsableCourseCard(page);
  await expect(firstCourse).toBeVisible();
  await firstCourse.getByRole("button", { name: /more info about/i }).click();
  await expect(page.getByRole("dialog", { name: /.+/ })).toBeVisible();
  await page.getByRole("button", { name: "Fork course" }).click();

  await expect(page).toHaveURL(/\/Lycium\/courses\//);
  await expect(await openCourseOutline(page)).toBeVisible();
  if (await page.getByRole("button", { name: "Close course outline" }).isVisible()) await page.getByRole("button", { name: "Close course outline" }).click();
  await expect(page.locator(".content-view")).toBeVisible();
  const forkUrl = page.url();
  const forkCourseName = (await page.locator(".course-name").innerText()).trim();
  expect(forkCourseName.toLowerCase()).toMatch(/^fork of /);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(forkUrl);
  await expect.poll(async () => (await page.locator(".course-name").innerText()).trim().toLowerCase()).toBe(
    forkCourseName.toLowerCase(),
  );

  const editCourseButton = page.getByRole("button", { name: "Edit course", exact: true });
  if (await editCourseButton.isVisible()) await editCourseButton.click();
  await expect(page.getByRole("button", { name: "Cancel course edits" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save course edits" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open course settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit course title" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit module title" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit section title" })).toBeVisible();

  await page.getByRole("button", { name: "Edit course title" }).click();
  await expect(page.locator(".course-edit-native-dialog")).toBeVisible();
  await page.locator("#course-edit-native-field").fill("Forked E2E Saved Course");
  await page.locator(".course-edit-native-dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".course-name")).toHaveText("Forked E2E Saved Course");

  await page.getByRole("button", { name: "Open course settings" }).click();
  await expect(page.getByRole("dialog", { name: "Course settings" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Course settings" })).toHaveCount(0);

  await expect(page.getByRole("button", { name: /add block/i })).toBeVisible();
  await page.getByRole("button", { name: /add block/i }).click();
  await expect(page.locator(".course-edit-native-dialog")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Text" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Card" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Video" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "iframe" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Heading" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Quiz" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".course-edit-native-dialog")).toHaveCount(0);

  await openCourseOutline(page);
  await page.locator(".sidebar-source-tab").click();
  if (await page.getByRole("button", { name: "Close course outline" }).isVisible()) await page.getByRole("button", { name: "Close course outline" }).click();
  await expect(page.locator(".course-sources-page")).toBeVisible();

  await page.getByRole("button", { name: "Save course edits" }).click();
  await expect(page.getByRole("button", { name: "Save course edits" })).toHaveCount(0);
  const savedDraftTitles = await page.evaluate(() => {
    const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]") as Array<{ title?: string }>;
    return drafts.map((draft) => draft.title ?? "");
  });
  expect(savedDraftTitles).toContain("Forked E2E Saved Course");
  expect(savedDraftTitles.some((title) => title.includes("conflict copy"))).toBe(false);
});
