import { expect, test } from "@playwright/test";

test("a publication detail deep link shows edition metadata and returns to Discover", async ({ page }) => {
  await page.goto("/Lycium/library/?publication=louis-general-chemistry-science-majors");

  await expect(page.getByRole("heading", { name: "General Chemistry", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Library" })).toHaveAttribute("href", "/Lycium/library");
  await expect(page.getByText("LOUIS: The Louisiana Library Network", { exact: false })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Contents", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Read book" })).toBeVisible();

  await page.getByRole("link", { name: "Back to Library" }).click();
  await expect(page).toHaveURL(/\/Lycium\/library\/?$/);
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
});

test("book information modal links to a shareable publication detail URL", async ({ page }) => {
  await page.goto("/Lycium/library/");
  await page.getByRole("button", { name: "Book info for General Chemistry" }).click();
  await page.getByRole("link", { name: "Publication details" }).click();

  await expect(page).toHaveURL(/\/Lycium\/library\/?\?publication=louis-general-chemistry-science-majors/);
  await expect(page.getByRole("heading", { name: "General Chemistry", exact: true })).toBeVisible();
});
