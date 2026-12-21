import { expect, test } from "@playwright/test";

test("a publication detail deep link shows edition metadata and returns to Discover", async ({ page }) => {
  await page.goto("/Lycium/library/publication?publication=louis-general-chemistry-science-majors");

  await expect(page.getByRole("heading", { name: "General Chemistry", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Library" })).toHaveAttribute("href", "/Lycium/library");
  await expect(page.locator(".library-publication-byline")).toContainText("LOUIS: The Louisiana Library Network");
  await expect(page.getByRole("heading", { name: "Table of contents", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Read in Lycium" })).toBeVisible();

  await page.getByRole("link", { name: "Back to Library" }).click();
  await expect(page).toHaveURL(/\/Lycium\/library\/?$/);
  await expect(page.getByRole("heading", { name: "Discover open textbooks" })).toBeVisible();
});

test("book information modal links to a shareable publication detail URL", async ({ page }) => {
  await page.goto("/Lycium/library/?view=catalog");
  await page.getByRole("button", { name: "Book info for General Chemistry" }).click();
  await page.getByRole("link", { name: "Publication details" }).click();

  await expect(page).toHaveURL(/\/Lycium\/library\/publication\?publication=louis-general-chemistry-science-majors/);
  await expect(page.getByRole("heading", { name: "General Chemistry", exact: true })).toBeVisible();
});
