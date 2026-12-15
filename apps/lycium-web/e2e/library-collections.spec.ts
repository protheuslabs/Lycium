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

  await page.goto("/Lycium/library/");
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  if (testInfo.project.name === "mobile-chrome") {
    await page.getByRole("button", { name: "Browse subjects" }).click();
  }

  const navigation = page.getByRole("complementary", { name: "Library browsing" });
  const collection = navigation.locator("details").filter({ hasText: "Science reading list" });
  await expect(collection).toBeVisible();
  await collection.locator("summary").click();
  await collection.getByRole("link", { name: "General Chemistry" }).click();
  await expect(page).toHaveURL(/publication=louis-general-chemistry-science-majors/);
  await expect(page.getByRole("heading", { name: "General Chemistry", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
});
