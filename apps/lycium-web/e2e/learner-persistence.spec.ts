import { expect, test } from "@playwright/test";
import demoCourse from "../src/courseData/persistentDemoCourse.json" with { type: "json" };
import { getSectionPathSlug } from "../src/utils/routeSlugs";

const courseId = "chemistry-atomic-structure-isotopes-demo";
const userA = "learner-a";
const userB = "learner-b";
const sectionId = "atomic-identity-and-isotope-notation";
const sectionSlug = getSectionPathSlug(demoCourse.modules[0]!.sections[0]!);

test("authenticated progress restores the last section and stays isolated by account", async ({ browser }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires the Supabase client configuration");
  const records: Record<string, Record<string, unknown>> = {};
  const context = await browser.newContext();
  await context.addInitScript(({ userId }) => {
    localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
      userId, email: `${userId}@example.test`, accessToken: `${userId}-access`, refreshToken: `${userId}-refresh`, expiresAt: Date.now() + 3_600_000,
    }));
  }, { userId: userA });
  await context.route("**/rest/v1/lycium_courses?*", route => route.fulfill({ json: [{
    id: courseId, title: demoCourse.title, short_description: demoCourse.shortDescription,
    discipline: "chemistry", academic_level: "undergrad", status: "published", published_version: 1,
  }] }));
  await context.route("**/rest/v1/lycium_course_versions?*", route => route.fulfill({ json: [{
    course_id: courseId, version: 1, document: demoCourse, validation: { valid: true },
  }] }));
  let enrolledAsA = false;
  await context.route("**/rest/v1/lycium_course_enrollments?*", async route => {
    if (route.request().method() === "POST") enrolledAsA = true;
    const rows = enrolledAsA ? [{
      user_id: userA, course_id: courseId, status: "active", enrolled_at: new Date().toISOString(),
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }] : [];
    await route.fulfill({ status: route.request().method() === "POST" ? 201 : 200, json: rows });
  });
  await context.route("**/rest/v1/lycium_course_learning_progress*", async route => {
    const userId = route.request().headers().authorization?.replace("Bearer ", "").replace("-access", "") ?? "";
    if (route.request().method() === "POST") {
      records[userId] = { ...route.request().postDataJSON(), updated_at: new Date().toISOString() };
      await route.fulfill({ status: 204, body: "" });
      return;
    }
    await route.fulfill({ json: records[userId] ? [records[userId]] : [] });
  });
  try {
    const firstPage = await context.newPage();
    await firstPage.goto(`/Lycium/courses/hosted/?courseId=${courseId}`);
    await firstPage.getByRole("button", { name: "Enroll and start learning" }).click();
    await expect(firstPage.getByRole("heading", { name: /Atomic structure and the three subatomic particles/ })).toBeVisible();
    await firstPage.getByRole("button", { name: "Mark section complete" }).click();
    await expect.poll(() => records[userA]?.last_visited_section_id).toBe(sectionId);
    expect(records[userA]?.completed_section_ids).toContain(sectionId);

    const restoredContext = await browser.newContext();
    await restoredContext.addInitScript(({ userId }) => {
      localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
        userId, email: `${userId}@example.test`, accessToken: `${userId}-access`, refreshToken: `${userId}-refresh`, expiresAt: Date.now() + 3_600_000,
      }));
    }, { userId: userA });
    await restoredContext.route("**/rest/v1/lycium_courses?*", route => route.fulfill({ json: [{
      id: courseId, title: demoCourse.title, short_description: demoCourse.shortDescription,
      discipline: "chemistry", academic_level: "undergrad", status: "published", published_version: 1,
    }] }));
    await restoredContext.route("**/rest/v1/lycium_course_versions?*", route => route.fulfill({ json: [{
      course_id: courseId, version: 1, document: demoCourse, validation: { valid: true },
    }] }));
    await restoredContext.route("**/rest/v1/lycium_course_enrollments?*", route => route.fulfill({ json: [{
      user_id: userA, course_id: courseId, status: "active", enrolled_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }] }));
    await restoredContext.route("**/rest/v1/lycium_course_learning_progress*", route => {
      const owner = route.request().headers().authorization?.replace("Bearer ", "").replace("-access", "") ?? "";
      return route.fulfill({ json: records[owner] ? [records[owner]] : [] });
    });
    try {
      const restoredPage = await restoredContext.newPage();
      await restoredPage.goto("/Lycium/my-learning/");
      const resume = restoredPage.getByRole("button", { name: `Resume ${demoCourse.title}` }).first();
      await expect(resume).toBeVisible();
      await resume.click();
      await expect(restoredPage).toHaveURL(new RegExp(`section=${sectionSlug}`));
    } finally {
      await restoredContext.close();
    }

    const secondContext = await browser.newContext();
    await secondContext.addInitScript(({ userId }) => {
      localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
        userId, email: `${userId}@example.test`, accessToken: `${userId}-access`, refreshToken: `${userId}-refresh`, expiresAt: Date.now() + 3_600_000,
      }));
    }, { userId: userB });
    await secondContext.route("**/rest/v1/lycium_courses?*", route => route.fulfill({ json: [{
      id: courseId, title: demoCourse.title, short_description: demoCourse.shortDescription,
      discipline: "chemistry", academic_level: "undergrad", status: "published", published_version: 1,
    }] }));
    await secondContext.route("**/rest/v1/lycium_course_versions?*", route => route.fulfill({ json: [{
      course_id: courseId, version: 1, document: demoCourse, validation: { valid: true },
    }] }));
    await secondContext.route("**/rest/v1/lycium_course_enrollments?*", route => route.fulfill({ json: [] }));
    await secondContext.route("**/rest/v1/lycium_course_learning_progress*", route => {
      const token = route.request().headers().authorization;
      const owner = token?.replace("Bearer ", "").replace("-access", "") ?? "";
      return route.fulfill({ json: records[owner] ? [records[owner]] : [] });
    });
    try {
      const secondPage = await secondContext.newPage();
      await secondPage.goto("/Lycium/my-learning/");
      await expect(secondPage.getByText("Find your first course")).toBeVisible();
      await secondPage.goto(`/Lycium/courses/hosted/?courseId=${courseId}`);
      await expect(secondPage.getByRole("heading", { name: demoCourse.title })).toBeVisible();
      await expect(secondPage.getByRole("button", { name: "Enroll and start learning" })).toBeVisible();
    } finally {
      await secondContext.close();
    }
  } finally {
    await context.close();
  }
});
