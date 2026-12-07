import { expect,type Page } from "@playwright/test";

export async function chooseDropdownOption(page: Page, label: string, optionName: string | RegExp) {
  const trigger = page.getByLabel(label);
  const currentText = (await trigger.textContent()) ?? "";
  if (typeof optionName === "string" && currentText.includes(optionName)) {
    return;
  }
  await trigger.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("option", { name: optionName }).first().click();
}

export function firstUsableCourseCard(page: Page) {
  return page
    .locator(".course-card:not(.create-course-card):not(.course-card--empty):not(.course-card--generating):not(.course-card--locked)")
    .first();
}

export async function openCreateCourseDialog(page: Page) {
  const createButton = page.getByRole("button", { name: "Create", exact: true });
  if (await createButton.count() === 0) await page.goto("/Lycium/studio");
  await expect(createButton).toBeVisible();
  await createButton.click();
  await expect(page.getByRole("dialog", { name: "Create Course" })).toBeVisible();
}

export async function mockVerifiedAiConnection(page: Page) {
  await page.route("**/v1/local/ai/providers", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "local-model",
          label: "Ollama Local",
          default_model: "test-model",
          model_fetch_supported: true,
          local_provider: true,
          credential_label: "local path",
          credential_placeholder: "Local Path",
        },
      ]),
    });
  });
  await page.route("**/v1/local/settings", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        agent_keys: [
          {
            id: "test-local-key",
            provider_id: "local-model",
            provider_label: "Ollama Local",
            key_preview: "http://localhost:11434",
            model: "test-model",
            models: ["test-model"],
            is_active: true,
            connection_status: "verified",
          },
        ],
      }),
    });
  });
}

export async function mockEmptyAiConnection(page: Page) {
  await page.route("**/v1/local/ai/providers", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });
  await page.route("**/v1/local/settings", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ agent_keys: [] }),
    });
  });
}

export async function seedReadyForReviewCourse(page: Page) {
  await page.goto("/Lycium/catalog");
  await page.evaluate(() => {
    const sourceRecord = {
      id: "source-e2e-review",
      type: "syllabus",
      title: "E2E Review Source",
      url: "https://example.edu/e2e-review-source",
    };
    const qualityReport = {
      gate: "publish",
      passed: true,
      score: 0.96,
      errors: [],
      warnings: [],
      metrics: {},
      checkedAt: "2026-06-06T00:00:00.000Z",
      workflow: {
        workflowVersion: "e2e",
        status: "passed",
        checkedAt: "2026-06-06T00:00:00.000Z",
        metrics: {},
        gates: [
          {
            gate: "review_publish",
            status: "passed",
            summary: "All publish-critical gates passed.",
            artifacts: {},
            issues: [],
          },
        ],
      },
    };
    const readyCourse = {
      key: "e2e-ready-review-course",
      title: "E2E Ready Review Course",
      source: "local",
      status: "ready_for_review",
      snapshotId: 987654,
      qualityReport,
      generation_trace: { quality_report: qualityReport },
      data: {
        title: "E2E Ready Review Course",
        shortDescription: "A seeded review-ready course for catalog lifecycle coverage.",
        category: "natural-sciences-mathematics",
        department: "chemistry",
        tags: ["e2e", "review"],
        sourceIds: [sourceRecord.id],
        sourceRecords: [sourceRecord],
        metadata: {
          curriculumBenchmarks: [{ id: "benchmark-e2e", title: "E2E Benchmark", sourceType: "syllabus" }],
          requirementOrigins: [{ title: "E2E requirement", originType: "common_academic_requirement" }],
          courseParityProfile: {
            coveragePercent: 92,
            commonRequiredTopics: ["source grounding", "review gates"],
          },
          sourceSlots: [
            {
              requiredConceptId: "source-grounding",
              primarySourceId: sourceRecord.id,
              fallbackSourceIds: [],
              replacementPolicy: "review_required",
            },
          ],
        },
        modules: [
          {
            id: "e2e-module",
            title: "Module 1",
            sourceIds: [sourceRecord.id],
            sections: [
              {
                id: "e2e-section",
                title: "Review section",
                pageType: "learn",
                sectionType: "lesson",
                sourceIds: [sourceRecord.id],
                content: [
                  {
                    type: "text",
                    value: "This review-ready course has enough evidence to exercise the publish lifecycle.",
                    sourceIds: [sourceRecord.id],
                  },
                ],
              },
            ],
          },
        ],
      },
    };
    const publishedCourse = {
      ...readyCourse,
      key: "e2e-published-course",
      title: "E2E Published Course",
      status: "published",
      snapshotId: 987655,
      data: {
        ...readyCourse.data,
        title: "E2E Published Course",
        shortDescription: "A seeded published course for catalog lifecycle coverage.",
      },
    };
    const existingCourses = JSON.parse(window.localStorage.getItem("lycium-local-course-drafts") ?? "[]");
    window.localStorage.setItem("lycium-local-course-drafts", JSON.stringify([readyCourse, publishedCourse, ...existingCourses.filter((course: { key?: string }) => course.key !== readyCourse.key && course.key !== publishedCourse.key)]));
  });
}

export async function seedCatalogProgram(page: Page) {
  await page.goto("/Lycium/catalog");
  await page.evaluate(() => {
    const program = {
      id: "e2e-catalog-program",
      title: "E2E Catalog Program",
      description: "A deterministic program fixture for catalog navigation.",
      programType: "skill_path",
      field: "Quality engineering",
      level: "professional",
      targetOutcome: "Navigate a source-backed program path.",
      learningOutcomes: [],
      entryRequirements: [],
      requirementGroups: [{
        id: "e2e-foundations",
        displayName: "E2E Foundations",
        groupKind: "foundation",
        purpose: "Exercise cluster navigation and linked course evidence.",
        learningOutcomes: [],
        requirements: [{ id: "e2e-course-requirement", type: "complete_course", courseId: "e2e-published-course" }],
        completionRule: { type: "complete_all" },
      }],
      estimatedHours: 10,
      masteryPolicy: { minimumMasteryPercent: 80 },
      version: "1.0.0",
      reviewStatus: "published",
    };
    window.localStorage.setItem("lycium-local-program-drafts", JSON.stringify([program]));
  });
}

export async function preparePage({ page }: { page: Page }) {
  await page.addInitScript(() => {
    if (window.sessionStorage.getItem("lycium-e2e-storage-cleared") === "1") {
      return;
    }
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.sessionStorage.setItem("lycium-e2e-storage-cleared", "1");
  });
}
