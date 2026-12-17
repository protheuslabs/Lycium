import { expect, test, type Page } from "@playwright/test";
import { mockLocalUiApi } from "./fixtures/localUiApi";

const manualCourseTitle = "Manual E2E Course";
const manualBlockBody = "Manual block body from E2E.";
const manualSourceUrl = "https://example.edu/manual-source";
const manualQuizQuestion = "What makes a Lycium course trustworthy?";
const manualQuizAnswer = "Traceable source citations";
const cancelledCourseTitle = "Cancelled E2E Course";

test.beforeEach(async ({ page }) => {
  await mockLocalUiApi(page);
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem("lycium-e2e-storage-cleared") === "1") {
      return;
    }
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.sessionStorage.setItem("lycium-e2e-storage-cleared", "1");
  });
});

async function createBlankManualCourse(page: Page) {
  await page.goto("/Lycium/studio");

  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Create Course" })).toBeVisible();
  await page.getByRole("tab", { name: "Manual" }).click();
  await page.getByRole("button", { name: "Create blank course" }).click();

  await expect(page).toHaveURL(/\/Lycium\/courses\//);
  await expect(page.locator(".course-name")).toHaveText("Untitled course");
  const editCourseButton = page.getByRole("button", { name: "Edit course", exact: true });
  if (await editCourseButton.isVisible()) {
    await editCourseButton.click();
  }
  await expect(page.getByRole("button", { name: "Save course edits" })).toBeVisible();
}

async function addBlock(page: Page, tabName: string, body: string) {
  await page.getByRole("button", { name: /^Add block$/i }).click();
  const addBlockDialog = page.locator("dialog.course-edit-native-dialog");
  await expect(addBlockDialog).toBeVisible();
  if (tabName !== "Text") {
    await addBlockDialog.getByRole("tab", { name: tabName }).click();
  }
  await expect(addBlockDialog.getByRole("tab", { name: tabName })).toHaveAttribute("aria-selected", "true");
  await addBlockDialog.getByRole("textbox").fill(body);
  await addBlockDialog.getByRole("button", { name: "Add block" }).click();
}

async function addTextBlock(page: Page, body: string) {
  await addBlock(page, "Text", body);
  await expect(page.getByText(body)).toBeVisible();
}

test("manual course editing saves title and added block content as a local draft", async ({ page }) => {
  await createBlankManualCourse(page);
  await page.getByRole("button", { name: "Edit course title" }).click();
  const titleDialog = page.locator("dialog.course-edit-native-dialog");
  await expect(titleDialog).toBeVisible();
  await titleDialog.getByRole("textbox").fill(manualCourseTitle);
  await titleDialog.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".course-name")).toHaveText(manualCourseTitle);

  await addTextBlock(page, manualBlockBody);

  await page.getByRole("button", { name: "Save course edits" }).click();

  const persistedDraft = await page.evaluate(
    ({ title, body }) => {
      const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
      return drafts.some((draft: unknown) => {
        const draftText = JSON.stringify(draft);
        return draftText.includes(title) && draftText.includes(body);
      });
    },
    { title: manualCourseTitle, body: manualBlockBody },
  );
  expect(persistedDraft).toBe(true);

  await page.goto("/Lycium/studio");
  await page.getByRole("searchbox", { name: "Search courses" }).fill(manualCourseTitle);
  await page.locator(".course-card").filter({ hasText: manualCourseTitle }).first().click();
  await expect(page.locator(".course-name")).toHaveText(manualCourseTitle);
});

test("manual course editing persists URL source attachments on content blocks", async ({ page }) => {
  await createBlankManualCourse(page);
  await addTextBlock(page, "Source-backed manual block.");

  await page.getByRole("button", { name: "Add a source for this block" }).first().click();
  const sourceDialog = page.getByRole("dialog", { name: "Add a source for this course" });
  await expect(sourceDialog).toBeVisible();
  await sourceDialog.getByPlaceholder("https://example.edu/source").fill(manualSourceUrl);
  await sourceDialog.getByRole("button", { name: "Add URL source" }).click();

  await expect(page.getByRole("button", { name: "Open source 1" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Save course edits" }).click();

  const persistedSource = await page.evaluate((url) => {
    const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
    return drafts.some((draft: unknown) => {
      const candidate = draft as {
        data?: {
          sourceRecords?: Array<{ id?: string; url?: string }>;
          modules?: Array<{ sections?: Array<{ content?: Array<{ sourceIds?: string[] }> }> }>;
        };
      };
      const sourceRecord = candidate.data?.sourceRecords?.find((source) => source.url === url);
      const sourceId = sourceRecord?.id;
      return Boolean(
        sourceId &&
          candidate.data?.modules?.some((module) =>
            module.sections?.some((section) =>
              section.content?.some((block) => Array.isArray(block.sourceIds) && block.sourceIds.includes(sourceId)),
            ),
          ),
      );
    });
  }, manualSourceUrl);

  expect(persistedSource).toBe(true);
});

test("course authoring adds and saves a native Atom Studio activity", async ({ page }) => {
  await createBlankManualCourse(page);
  await addBlock(page, "Interactive tool", "Build carbon-14 and explain what changed.");
  await expect(page.getByRole("region", { name: "Atom Studio activity" })).toBeVisible();
  const atom = page.frameLocator('iframe[title="Atom Studio activity"]');
  await expect(atom.getByRole("application", { name: "Atomic construction canvas" })).toBeVisible();
  await atom.getByRole("button", { name: "Add neutron" }).click();
  await expect(page.getByText(/Your atom: 6 protons, 7 neutrons, 6 electrons\. Mass number 13; charge 0\./)).toBeVisible();
  await page.getByLabel("Activity assistance").selectOption("assessment");
  await expect(page.getByText(/Your atom:/)).toHaveCount(0);
  await page.getByLabel("Activity instrument").selectOption("periodic-table");
  await expect(page.frameLocator('iframe[title="Periodic Table activity"]').getByRole("grid", { name: "Periodic table of elements" })).toBeVisible();
  await page.getByRole("button", { name: "Save course edits" }).click();

  const savedToolActivity = await page.evaluate(() => {
    const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
    return drafts.some((draft: unknown) => JSON.stringify(draft).includes('"toolId":"periodic-table"') && JSON.stringify(draft).includes('"assistance":"assessment"'));
  });
  expect(savedToolActivity).toBe(true);
});

test("course authoring embeds a referenced Slideshow and saves its stable reference", async ({ page }) => {
  await createBlankManualCourse(page);
  await addBlock(page, "Slideshow", "chemistry-atomic-structure-demo");
  const lecture = page.frameLocator('iframe[src*="/embed/slideshow"]');
  await expect(lecture.getByRole("heading", { name: /Atomic/i }).first()).toBeVisible();
  await lecture.getByRole("button", { name: "Next chapter" }).click();
  await expect(lecture.getByLabel("Choose chapter")).toHaveValue("1");
  await page.getByRole("button", { name: "Save course edits" }).click();

  const savedPresentationRef = await page.evaluate(() => {
    const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
    return drafts.some((draft: unknown) => JSON.stringify(draft).includes('"presentationRef":"chemistry-atomic-structure-demo"'));
  });
  expect(savedPresentationRef).toBe(true);
});

test("manual course editing persists quiz question and answer edits", async ({ page }) => {
  await createBlankManualCourse(page);
  await addBlock(page, "Quiz", "Manual Quiz E2E");

  await expect(page.getByText("Replace this with the quiz question.")).toBeVisible();
  await page.getByRole("button", { name: "Edit question" }).click();
  const questionDialog = page.locator("dialog.course-edit-native-dialog");
  await expect(questionDialog).toBeVisible();
  await questionDialog.getByRole("textbox").fill(manualQuizQuestion);
  await questionDialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(manualQuizQuestion)).toBeVisible();

  await page.getByRole("button", { name: "Edit answer" }).first().click();
  const answerDialog = page.locator("dialog.course-edit-native-dialog");
  await expect(answerDialog).toBeVisible();
  await answerDialog.getByRole("textbox").fill(manualQuizAnswer);
  await answerDialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(manualQuizAnswer)).toBeVisible();

  await page.getByRole("button", { name: "Save course edits" }).click();

  const persistedQuiz = await page.evaluate(
    ({ question, answer }) => {
      const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
      return drafts.some((draft: unknown) => {
        const draftText = JSON.stringify(draft);
        return draftText.includes(question) && draftText.includes(answer);
      });
    },
    { question: manualQuizQuestion, answer: manualQuizAnswer },
  );

  expect(persistedQuiz).toBe(true);
});

test("project text submissions survive a page reload", async ({ page }) => {
  await createBlankManualCourse(page);
  await addBlock(page, "Project", "Create a concise evidence-backed project.");
  await page.getByRole("button", { name: "Save course edits" }).click();

  await page.getByRole("textbox", { name: "Text submission" }).fill("A concise project submission.");
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resubmit", exact: true })).toBeVisible();

  const storedSubmission = await page.evaluate(() =>
    Object.keys(window.localStorage).some((key) => {
      if (!key.startsWith("lycium:project-submission:")) return false;
      const record = JSON.parse(window.localStorage.getItem(key) ?? "null") as { submitted?: boolean } | null;
      return record?.submitted === true;
    }),
  );
  expect(storedSubmission).toBe(true);

  await page.reload();
  await expect(page.getByRole("button", { name: "Resubmit", exact: true })).toBeVisible();
});

test("manual course editing persists sidebar section and module changes", async ({ page }) => {
  await createBlankManualCourse(page);
  if ((await page.locator(".sidebar-section-list:visible").count()) === 0) {
    await page.getByRole("button", { name: "Course outline", exact: true }).click();
  }

  await page.getByRole("button", { name: "Add section" }).click();
  await expect(page.getByRole("button", { name: /^1\.2 Section title/ })).toBeVisible();

  await page.getByRole("button", { name: "Delete 1.2 Section title" }).click();
  const deleteDialog = page.getByRole("dialog", { name: "Delete section" });
  await expect(deleteDialog).toBeVisible();
  await deleteDialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("button", { name: /^1\.2 Section title/ })).toHaveCount(0);

  await page.getByRole("button", { name: "Add module" }).click();
  await expect(page.getByRole("button", { name: /^Module 2: Module title/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^2\.1 Section title/ })).toBeVisible();
  if (await page.getByRole("dialog", { name: "Course outline", exact: true }).isVisible()) {
    await page.getByRole("button", { name: "Close course outline", exact: true }).click();
  }
  await page.getByRole("button", { name: "Save course edits" }).click();

  const persistedStructure = await page.evaluate(() => {
    const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
    return drafts.some((draft: unknown) => {
      const candidate = draft as {
        data?: {
          modules?: Array<{ sections?: unknown[] }>;
        };
      };
      const modules = candidate.data?.modules ?? [];
      return modules.length === 2 && modules[0]?.sections?.length === 1 && modules[1]?.sections?.length === 1;
    });
  });

  expect(persistedStructure).toBe(true);
});

test("manual course editing cancel reverts unsaved changes", async ({ page }) => {
  await createBlankManualCourse(page);

  await page.getByRole("button", { name: "Edit course title" }).click();
  const titleDialog = page.locator("dialog.course-edit-native-dialog");
  await expect(titleDialog).toBeVisible();
  await titleDialog.getByRole("textbox").fill(cancelledCourseTitle);
  await titleDialog.getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".course-name")).toHaveText(cancelledCourseTitle);

  await page.getByRole("button", { name: "Cancel course edits" }).click();
  await expect(page.locator(".course-name")).toHaveText("Untitled course");
  await expect(page.getByRole("button", { name: "Edit course" })).toBeVisible();

  const persistedCancelledTitle = await page.evaluate((title) => {
    const drafts = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
    return drafts.some((draft: unknown) => JSON.stringify(draft).includes(title));
  }, cancelledCourseTitle);

  expect(persistedCancelledTitle).toBe(false);
});
