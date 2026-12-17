import { expect, test } from "@playwright/test";

test("browse a saved publication collection from the Library navigation", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-library-collections:v1", JSON.stringify([{
      id: "e2e-collection-science",
      name: "Science reading list",
      publicationIds: ["louis-general-chemistry-science-majors"],
      createdAt: "2026-12-13T00:00:00.000Z",
      updatedAt: "2026-12-13T00:00:00.000Z",
    }]));
  });

  await page.goto("/Lycium/library/?view=catalog");
  await expect(page.getByRole("heading", { name: "All publications", exact: true })).toBeVisible();
  if (testInfo.project.name === "mobile-chrome") {
    await page.getByRole("button", { name: "Library navigation" }).click();
    await page.getByRole("navigation", { name: "Library navigation" }).getByRole("link", { name: "Collections" }).click();
  } else {
    await page.getByRole("complementary", { name: "Library navigation" }).getByRole("link", { name: "Collections" }).click();
  }
  await expect(page.getByRole("heading", { name: "Science reading list" })).toBeVisible();
  await page.locator(".library-collection-content").getByRole("link", { name: /General Chemistry/ }).click();
  await expect(page).toHaveURL(/publication=louis-general-chemistry-science-majors/);
  await expect(page.getByRole("heading", { name: "General Chemistry", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
});
