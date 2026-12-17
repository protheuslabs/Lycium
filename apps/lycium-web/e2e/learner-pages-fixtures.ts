import { mockLocalUiApi } from "./fixtures/localUiApi";
import { type Page } from "@playwright/test";

export const activeTitle = "A Long Course Title About Evidence, Reasoning, and the Practice of Learning";

export const completedTitle = "Understanding Economic Decisions";

export const freshTitle = "A New Subject to Explore";

export async function followPrimaryNavigation(page: Page, name: string) {
  if (name === "Dashboard" && await page.locator(".top-bar-dashboard").isVisible()) {
    await page.locator(".top-bar-dashboard").click();
    return;
  }
  const menu = page.getByRole("button", { name: "Open navigation", exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("navigation", { name: "Primary navigation", exact: true }).getByRole("link", { name, exact: true }).click();
}

export function makeCourse(key: string, title: string, category = "natural-sciences-mathematics") {
  return {
    key,
    title,
    source: "local",
    status: "published",
    data: {
      title,
      category,
      shortDescription:
        "A course fixture with real structure and independently stored learning progress.",
      metadata: { editPolicy: { editable: false } },
      modules: [
        {
          id: "shared-module",
          title: "Module 1: Foundations",
          sections: [
            {
              id: "shared-one",
              title: "First lesson",
              content: [{ type: "text", value: "An introductory explanation." }],
            },
            {
              id: "shared-two",
              title: "Applying the ideas",
              content: [
                { type: "text", value: "Practice connects an explanation to a concrete task." },
              ],
            },
            {
              id: "shared-three",
              title: "Bringing it together",
              content: [{ type: "text", value: "A concluding lesson." }],
            },
          ],
        },
      ],
    },
  };
}

export async function preparePage({ page }: { page: Page }) {
  await mockLocalUiApi(page);
  await page.addInitScript(
    ({ activeTitle, courses }) => {
      if (sessionStorage.getItem("learner-pages-seeded")) return;
      localStorage.clear();
      localStorage.setItem("lycium-theme-mode", "light");
      localStorage.setItem("lycium-local-course-drafts", JSON.stringify(courses));
      localStorage.setItem(
        "lycium-progress-active",
        JSON.stringify({ completedSectionIds: ["shared-one"], sectionStatuses: {} }),
      );
      localStorage.setItem(
        "lycium-bookmark-active",
        JSON.stringify({
          course_key: "active",
          course_title: activeTitle,
          section_id: "shared-two",
          path: "/outdated/path",
        }),
      );
      localStorage.setItem(
        "lycium-progress-completed",
        JSON.stringify({
          completedSectionIds: ["shared-one", "shared-two", "shared-three"],
          sectionStatuses: {},
        }),
      );
      sessionStorage.setItem("learner-pages-seeded", "1");
    },
    {
      activeTitle,
      courses: [
        makeCourse("active", activeTitle),
        makeCourse("completed", completedTitle, "business-management"),
        makeCourse("fresh", freshTitle),
        { ...makeCourse("unfinished", "Unfinished Generation"), status: "draft" },
      ],
    },
  );
}
