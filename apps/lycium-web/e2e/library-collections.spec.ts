import { expect, test } from "@playwright/test";

test("Collections support creating, adding, renaming and removing books", async ({ page }) => {
  await page.goto("/Lycium/library/collections");
  await page.getByLabel("New collection").fill("Chemistry reading");
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Chemistry reading" })).toBeVisible();
  const picker = page.getByPlaceholder("Search title, author, or subject");
  await picker.fill("General Chemistry");
  const row = page.locator(".library-collection-picker li").first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.getByRole("button", { name: "Add", exact: true }).click();
  await expect(row.getByRole("button", { name: "Added" })).toBeDisabled();
  await page.getByLabel("Rename collection").fill("Science reading");
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Science reading" })).toBeVisible();
  const book = page.locator(".library-collection-books li").first();
  await expect(book).toBeVisible();
  await book.getByRole("button", { name: /Remove/ }).click();
  await expect(page.getByText("This collection is empty.")).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("Your reading lists start here.")).toBeVisible();
});
