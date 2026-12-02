import { expect, test } from "@playwright/test";

test("Library is a primary destination and opens a cited textbook section", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run the Library desktop workflow once.");
  await page.goto("/Lycium/");
  await page.getByRole("link", { name: "Library", exact: true }).click();
  await expect(page).toHaveURL(/\/Lycium\/library\/?$/);
  await expect(page.getByRole("heading", { name: "Library", exact: true })).toBeVisible();
  await expect(page.getByText("General Chemistry", { exact: true })).toBeVisible();

  await page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" }).fill("Atomic Structure");
  await page.getByRole("button", { name: "Atomic Structure and Symbolism (2.3)" }).click();
  await expect(page.getByRole("heading", { name: "Atomic Structure and Symbolism (2.3)" })).toBeVisible();
  await expect(page.getByText("This reading edition is being prepared")).toBeVisible();
  await expect(page.getByRole("link", { name: "Read this section in the original edition" })).toHaveAttribute("href", "https://louis.pressbooks.pub/chemistry1/chapter/atomic-structure-and-symbolism-2-3/");
  await page.getByRole("button", { name: "Bookmark this section" }).click();
  await expect(page.getByRole("button", { name: "Remove bookmark" })).toHaveAttribute("aria-pressed", "true");
});
