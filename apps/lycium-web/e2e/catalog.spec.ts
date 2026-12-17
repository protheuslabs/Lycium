import { openCourseOutline } from "./fixtures/siteNavigation";
import { preparePage } from "./catalog-fixtures";
import { expect,test } from "@playwright/test";
import { openSiteSettings } from "./fixtures/siteNavigation";
import { chooseDropdownOption,firstUsableCourseCard,openCreateCourseDialog,mockVerifiedAiConnection,mockEmptyAiConnection,seedReadyForReviewCourse,seedCatalogProgram } from "./catalog-fixtures";


test.beforeEach(preparePage);
test("manual course creation opens a blank editable draft", async ({ page }) => {
  await page.goto("/Lycium/studio");

  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Create Course" })).toBeVisible();
  await page.getByRole("tab", { name: "Manual" }).click();
  await page.getByRole("button", { name: "Create blank course" }).click();

  await expect(page).toHaveURL(/\/Lycium\/courses\//);
  await expect(page.locator(".course-name")).toHaveText("Untitled course");
  await expect(page.getByRole("button", { name: "Edit course" })).toBeVisible();
  await expect(await openCourseOutline(page)).toContainText("1.1");
});

test("under-sourced AI creation remains openable with an incomplete-sources notice", async ({ page }) => {
  await mockVerifiedAiConnection(page);
  await page.goto("/Lycium/catalog");
  await openSiteSettings(page);
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.getByRole("button", { name: /close settings/i }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/catalog$/);
  await openCreateCourseDialog(page);
  await page.getByPlaceholder("Describe the course you want to build...").fill("Lifecycle Course");
  await chooseDropdownOption(page, "College", "College of Natural Sciences and Mathematics");
  await chooseDropdownOption(page, "Department", "Chemistry");
  const createButton = page.getByRole("dialog", { name: "Create Course" }).getByRole("button", { name: /^Create course$/i });
  await expect(createButton).toBeEnabled();
  await createButton.click();
  await expect(page).toHaveURL(/\/Lycium\/courses\//);
  await expect(page.locator(".course-source-notice")).toContainText("Source coverage for this course is incomplete");
  await expect(page.locator(".course-source-notice")).toContainText("Uncited claims have not been verified");

  await page.goto("/Lycium/studio");
  const sourceGatedCard = page.locator(".course-card").filter({ hasText: "Lifecycle Course" }).first();
  await expect(sourceGatedCard).toBeVisible();
  await expect(sourceGatedCard.locator(".course-lifecycle-badge-source")).toHaveCount(0);
  await expect(sourceGatedCard.getByRole("button", { name: "Add sources", exact: true })).toHaveCount(0);
  await expect(sourceGatedCard).not.toContainText("Needs sources");
  await sourceGatedCard.click();
  await expect(page).toHaveURL(/\/Lycium\/courses\//);
  await page.getByRole("button", { name: "Resume course", exact: true }).click();
  await expect(page.locator(".content-view")).toBeVisible();
  await expect(page.locator(".course-source-notice")).toContainText("Source coverage for this course is incomplete");
  await expect(page.locator(".course-source-notice")).toContainText("Uncited claims have not been verified");
});

test("catalog lifecycle badges expose review-ready and published states", async ({ page }) => {
  await seedReadyForReviewCourse(page);
  await page.goto("/Lycium/studio");

  await page.getByRole("searchbox", { name: "Search courses" }).fill("E2E Ready Review Course");
  const readyCard = page.locator(".course-card").filter({ hasText: "E2E Ready Review Course" }).first();
  await expect(readyCard).toBeVisible();
  await readyCard.getByRole("button", { name: "More info about E2E Ready Review Course" }).click();
  await expect(page.getByRole("dialog", { name: "E2E Ready Review Course" })).toBeVisible();
  await expect(page.getByText("Generation review")).toBeVisible();
  await expect(page.getByText("Publish gate")).toBeVisible();
  await expect(page.locator(".course-review-status-review")).toHaveText("Publish ready");
  await expect(page.getByRole("button", { name: "Publish course" })).toBeEnabled();
  await page.keyboard.press("Escape");

  await page.getByRole("searchbox", { name: "Search courses" }).fill("E2E Published Course");
  const publishedCard = page.locator(".course-card").filter({ hasText: "E2E Published Course" }).first();
  await expect(publishedCard).toBeVisible();
  await publishedCard.click();
  await expect(page).toHaveURL(/\/Lycium\/courses\//);
  await page.getByRole("button", { name: "Start course", exact: true }).click();
  await expect(page.locator(".content-view")).toBeVisible();
});

test("catalog loads, exposes create flow, and opens a course", async ({ page }) => {
  await seedReadyForReviewCourse(page);
  await page.goto("/Lycium/studio");
  await expect(page.getByRole("button", { name: "Create", exact: true })).toBeVisible();
  await openCreateCourseDialog(page);
  await expect(page.getByPlaceholder("Describe the course you want to build...")).toBeVisible();
  await page.getByRole("button", { name: /close create course/i }).click();
  await page.getByRole("searchbox", { name: "Search courses" }).fill("E2E Published Course");

  const firstCourse = firstUsableCourseCard(page);
  await expect(firstCourse).toBeVisible();
  await firstCourse.click();
  await page.getByRole("button", { name: "Start course", exact: true }).click();
  await expect(await openCourseOutline(page)).toBeVisible();
  if (await page.getByRole("button", { name: "Close course outline" }).isVisible()) await page.getByRole("button", { name: "Close course outline" }).click();
  await expect(page.locator(".content-view")).toBeVisible();
});

test("catalog program and cluster navigation is data-driven", async ({ page }) => {
  await seedReadyForReviewCourse(page);
  await seedCatalogProgram(page);
  await page.goto("/Lycium/catalog/programs");
  await expect(page.getByLabel("Select catalog view level")).toContainText("Programs");

  const firstProgram = page.locator(".program-showcase-card").first();
  await expect(firstProgram).toBeVisible();
  const programTitle = (await firstProgram.locator("h3").innerText()).trim();
  expect(programTitle.length).toBeGreaterThan(0);

  await firstProgram.getByRole("button").first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/Lycium\/catalog\/[^/]+$/);
  await expect(page.getByLabel("Select catalog view level")).toContainText("Clusters");

  const firstCluster = page.locator(".program-showcase-card").first();
  await expect(firstCluster).toBeVisible();
  const clusterTitle = (await firstCluster.locator("h3").innerText()).trim();
  expect(clusterTitle.length).toBeGreaterThan(0);

  await firstCluster.getByRole("button").first().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/Lycium\/catalog\/[^/]+\/[^/]+$/);
  await expect(page.getByLabel("Select catalog view level")).toContainText("Courses");
  await expect(page.getByLabel(`${clusterTitle} requirements`)).toBeVisible();
  await expect(page.locator(".catalog-requirement-row").first()).toBeVisible();
  await expect(page.locator(".catalog-requirement-main").first()).toContainText(/evidence refs|Needs source evidence/);
  const firstClusterCourse = page.locator(".course-card:not(.create-course-card)").first();
  await expect(firstClusterCourse).toBeVisible();
  await expect(firstClusterCourse).toContainText("Satisfies:");
});
test("catalog search, filters, sort, and locked card behavior are generic", async ({ page }) => {
  await seedReadyForReviewCourse(page);
  await page.goto("/Lycium/catalog");
  await page.getByRole("searchbox", { name: "Search courses" }).fill("E2E Published Course");
  const firstCourse = firstUsableCourseCard(page);
  await expect(firstCourse).toBeVisible();
  const firstCourseTitle = (await firstCourse.locator("h3").innerText()).trim();
  const searchToken = firstCourseTitle.split(/\s+/).find((token) => token.length > 2) ?? firstCourseTitle;

  await page.getByRole("searchbox", { name: "Search courses" }).fill(searchToken);
  await expect(page.locator(".course-card").filter({ hasText: firstCourseTitle }).first()).toBeVisible();

  await chooseDropdownOption(page, "Sort courses", /Sort by Completion/);
  await expect(page.getByLabel("Sort courses")).toContainText("Completion");

  await page.getByRole("button", { name: /^Filters/ }).click();
  await expect(page.getByRole("dialog", { name: "Catalog filters" })).toBeVisible();
  await expect(page.getByLabel("Filter by college")).toBeVisible();
  await page.getByRole("button", { name: "Reset filters" }).click();

  const lockedCourse = page.locator(".course-card--locked").first();
  if (await lockedCourse.count()) {
    const currentUrl = page.url();
    await lockedCourse.click();
    await expect(page).toHaveURL(currentUrl);
  }
});
test("create-course modal reflects locked and unlocked AI states", async ({ page }) => {
  await page.goto("/Lycium/studio");

  await openCreateCourseDialog(page);
  await expect(page.getByRole("note", { name: "AI course creation is locked." })).toBeVisible();
  await expect(page.getByPlaceholder("Describe the course you want to build...")).toBeDisabled();
  await expect(page.getByRole("button", { name: /add another link/i })).toBeDisabled();
  const lockedDialog = page.getByRole("dialog", { name: "Create Course" });
  await expect(lockedDialog.getByRole("button", { name: /^Create course$/i })).toBeDisabled();
  await page.getByRole("button", { name: /close create course/i }).click();

  await mockVerifiedAiConnection(page);
  await page.reload();
  await openSiteSettings(page);
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await expect(page.getByPlaceholder("Local Path")).toHaveValue("http://localhost:11434");
  await page.getByRole("button", { name: /close settings/i }).click();
  await expect(page.getByRole("dialog", { name: "Settings" })).toHaveCount(0);
  await openCreateCourseDialog(page);
  await expect(page.getByRole("note", { name: "AI course creation is locked." })).toHaveCount(0);

  const description = page.getByPlaceholder("Describe the course you want to build...");
  await expect(description).toBeEnabled();
  await description.fill("Create a source-backed course from the supplied material.");
  await expect(page.getByRole("button", { name: /add another link/i })).toBeEnabled();
  await chooseDropdownOption(page, "College", "College of Natural Sciences and Mathematics");
  await chooseDropdownOption(page, "Department", "Chemistry");
  const unlockedDialog = page.getByRole("dialog", { name: "Create Course" });
  await expect(unlockedDialog.getByRole("button", { name: /^Create course$/i })).toBeEnabled();
});

test("catalog controls support keyboard navigation and modal focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/Lycium/studio");

  await page.getByLabel("Select catalog view level").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox", { name: "Select catalog view level" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox", { name: "Select catalog view level" })).toHaveCount(0);

  await page.getByRole("button", { name: "Create", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Create Course" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Create Course" })).toHaveCount(0);
});
test("settings changes persist as the learner enters the course shell", async ({ page }) => {
  await mockEmptyAiConnection(page);
  await seedReadyForReviewCourse(page);
  await page.goto("/Lycium/catalog");
  await openSiteSettings(page);
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await page.getByRole("radio", { name: "Dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: /close settings/i }).click();
  await expect(page).toHaveURL(/\/Lycium\/catalog$/);
  await page.getByRole("searchbox", { name: "Search courses" }).fill("E2E Published Course");

  const firstCourse = firstUsableCourseCard(page);
  await firstCourse.click();
  await page.getByRole("button", { name: "Start course", exact: true }).click();
  await expect(page.locator(".content-view")).toBeVisible();
  await expect(page).toHaveURL(/\/Lycium\/courses\//);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
