import { expect, test } from "@playwright/test";

test("catalog separates publication and indexed passage results with provenance", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Search integration runs once in Chromium.");
  test.setTimeout(60_000);
  await page.goto("/Lycium/library?view=catalog");
  await page.getByRole("searchbox", { name: "Search books, topics, authors, and subjects" }).fill("Creative Commons Attribution");
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("heading", { name: /Results for/ })).toBeVisible();
  await expect(results.getByRole("heading", { name: /Passages/ })).toBeVisible({ timeout: 30_000 });
  await expect(results.locator(".library-passage-attribution, [class*='passageAttribution']").first()).not.toBeEmpty();
  await results.getByRole("button", { name: "Publications", exact: true }).click();
  await expect(results.getByRole("heading", { name: /Passages/ })).toHaveCount(0);
});
