import type { Page } from "@playwright/test";

export async function openCourseOutline(page: Page) {
  const drawer = page.locator("dialog#course-outline-panel");
  if ((page.viewportSize()?.width ?? 1024) <= 860 && !(await drawer.isVisible())) {
    await page.getByRole("button", { name: "Course outline", exact: true }).click();
  }
  return page.locator("#course-outline-panel");
}

export async function openSiteSettings(page: Page) {
  const accountMenu = page.getByRole("button", { name: /^Account menu for / });
  if (await accountMenu.count()) {
    await accountMenu.click();
    await page.getByRole("navigation", { name: "Site options", exact: true }).getByRole("link", { name: "Settings", exact: true }).click();
    return;
  }
  await page.goto("/Lycium/settings");
}
