import { expect, test } from "@playwright/test";
import demoCourse from "../src/courseData/persistentDemoCourse.json" with { type: "json" };

const courseId = "chemistry-atomic-structure-isotopes-demo";
const email = "learner@example.test";

test("an authenticated learner enrolls in a published course and finds it in My Learning", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires the Supabase client configuration");
  const accountEnrollments: Array<Record<string, unknown>> = [];
  await page.addInitScript(({ email }) => {
    localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
      userId: "learner-user",
      email,
      accessToken: "learner-access-token",
      refreshToken: "learner-refresh-token",
      expiresAt: Date.now() + 3_600_000,
    }));
  }, { email });
  await page.route("**/rest/v1/lycium_courses?*", route => route.fulfill({ json: [{
    id: courseId,
    title: demoCourse.title,
    short_description: demoCourse.shortDescription,
    discipline: "chemistry",
    academic_level: "undergrad",
    status: "published",
    published_version: 1,
  }] }));
  await page.route("**/rest/v1/lycium_course_versions?*", route => route.fulfill({ json: [{
    course_id: courseId,
    version: 1,
    document: demoCourse,
    validation: { valid: true },
  }] }));
  await page.route("**/rest/v1/lycium_course_enrollments?*", async route => {
    const request = route.request();
    if (request.method() === "POST") {
      expect(request.postDataJSON()).toEqual({ course_id: courseId });
      expect(request.headers().authorization).toBe("Bearer learner-access-token");
      const row = {
        user_id: "learner-user",
        course_id: courseId,
        status: "active",
        enrolled_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      accountEnrollments.push(row);
      await route.fulfill({ json: [row] });
      return;
    }
    await route.fulfill({ json: accountEnrollments });
  });

  await page.goto(`/Lycium/courses/hosted/?courseId=${courseId}`);
  await page.getByRole("button", { name: "Enroll and start learning" }).click();
  await expect.poll(() => accountEnrollments.length).toBe(1);
  await page.goto("/Lycium/my-learning/");
  await expect(page.getByLabel("In progress").getByRole("heading", { name: demoCourse.title })).toBeVisible();
  await expect(page.getByRole("button", { name: `Resume ${demoCourse.title}` }).first()).toBeVisible();
});

test("anonymous learners can still open public course content without enrolling", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires the Supabase client configuration");
  await page.route("**/rest/v1/lycium_courses?*", route => route.fulfill({ json: [{
    id: courseId,
    title: demoCourse.title,
    short_description: demoCourse.shortDescription,
    discipline: "chemistry",
    academic_level: "undergrad",
    status: "published",
    published_version: 1,
  }] }));
  await page.route("**/rest/v1/lycium_course_versions?*", route => route.fulfill({ json: [{ course_id: courseId, version: 1, document: demoCourse, validation: { valid: true } }] }));
  await page.goto(`/Lycium/courses/hosted/?courseId=${courseId}`);
  await expect(page.getByRole("heading", { name: demoCourse.title })).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in to enroll" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Read|Start|Continue/ })).not.toBeVisible();
});
