import { expect, test } from "@playwright/test";

test("Catalog layout, subject and sort survive refresh and shared links", async ({ page }) => {
  await page.goto("/Lycium/library?view=catalog&subject=Chemistry&sort=author&layout=list");
  await expect(page.getByLabel("Filter by subject")).toHaveValue("Chemistry");
  await expect(page.getByLabel("Sort books")).toHaveValue("author");
  await expect(page.getByRole("button", { name: "List view" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Grid view" }).click();
  await expect(page).toHaveURL(/layout=grid/);
  await page.reload();
  await expect(page.getByRole("button", { name: "Grid view" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Filter by subject")).toHaveValue("Chemistry");
});
