import { expect, test } from "@playwright/test";

test("personal library separates saved and recently opened books", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run personal storage workflow once.");
  await page.goto("/Lycium/library?view=catalog&tab=my-library");
  const views = page.getByRole("group", { name: "Personal library view" });
  await expect(views).toBeVisible();
  await views.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(views.getByRole("button", { name: "Saved", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Continue reading" })).toHaveCount(0);
  await views.getByRole("button", { name: "Recently opened" }).click();
  await expect(page.getByText("No recently opened books")).toBeVisible();
});

test("personal library restores saved books and reading history separately", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run personal storage workflow once.");
  await page.goto("/Lycium/library");
  const books = await page.evaluate(async () => {
    const manifest = await (await fetch("/Lycium/library-data/manifest.json")).json();
    const [saved, recent] = manifest.publications;
    const edition = manifest.editions.find((item: { id: string }) => item.id === recent.editionIds[0]);
    const section = edition.content.find((node: { contentPath?: string; blocks?: unknown[] }) => node.contentPath || node.blocks?.length);
    localStorage.setItem("lycium-library-favorites:v1", JSON.stringify([saved.id]));
    localStorage.setItem(`lycium-library-position:v1:${recent.id}:${edition.id}`, JSON.stringify({ sectionId: section.id, readingMode: "normalized", updatedAt: new Date().toISOString() }));
    return { saved: saved.title as string, recent: recent.title as string };
  });
  await page.goto("/Lycium/library?view=catalog&tab=my-library");
  const views = page.getByRole("group", { name: "Personal library view" });
  await views.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(page.locator(".library-book-card").filter({ hasText: books.saved })).toBeVisible();
  await expect(page.locator(".library-book-card").filter({ hasText: books.recent })).toHaveCount(0);
  await views.getByRole("button", { name: "Recently opened" }).click();
  await expect(page.getByRole("button", { name: `Continue reading ${books.recent}` })).toBeVisible();
  await expect(page.locator(".library-book-card").filter({ hasText: books.saved })).toHaveCount(0);
  page.once("dialog", dialog => dialog.dismiss());
  await page.getByRole("button", { name: `Remove ${books.recent} from reading history` }).click();
  await expect(page.getByRole("button", { name: `Continue reading ${books.recent}` })).toBeVisible();
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: `Remove ${books.recent} from reading history` }).click();
  await expect(page.getByText("No recently opened books")).toBeVisible();
  await views.getByRole("button", { name: "Saved", exact: true }).click();
  await expect(page.locator(".library-book-card").filter({ hasText: books.saved })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" });
  await search.fill(books.recent);
  await expect(page.locator(".library-search-publication-results")).toHaveCount(0);
});
