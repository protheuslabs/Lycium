import { expect, test } from "@playwright/test";

test("checklist search combines with completion filters without deleting items", async ({ page }) => {
  await page.goto("/Lycium/utilities/checklist-builder");
  await page.getByRole("textbox", { name: "New checklist item" }).fill("Review orbital notes");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  const search = page.getByRole("searchbox", { name: "Checklist search" });
  await search.fill("orbital");
  await expect(page.getByRole("button", { name: "Toggle Review orbital notes" })).toBeVisible();
  await page.getByRole("button", { name: "Completed", exact: true }).click();
  await expect(page.getByText("0 matches")).toBeVisible();
  await page.getByRole("button", { name: "Clear filter" }).click();
  await page.getByRole("button", { name: "All", exact: true }).click();
  await expect(page.getByRole("button", { name: "Toggle Review orbital notes" })).toBeVisible();
});

test("journal search narrows recorded dates", async ({ page }) => {
  await page.goto("/Lycium/utilities/daily-journal");
  await page.getByLabel("Journal date").fill("2026-01-12");
  await page.getByLabel("Journal entry").fill("A distinctive study note");
  await page.getByLabel("Search journal entries").fill("distinctive");
  await page.getByLabel("Recorded entries").selectOption("2026-01-12");
  await expect(page.getByLabel("Journal entry")).toHaveValue("A distinctive study note");
  await page.getByLabel("Search journal entries").fill("no matching entry");
  await expect(page.getByLabel("Recorded entries").locator("option")).toHaveCount(1);
});

test("meeting agenda order persists", async ({ page }) => {
  await page.goto("/Lycium/utilities/meeting-planner");
  const down = page.getByRole("button", { name: "Move Review last week's action items down" });
  await expect(down).toBeEnabled();
  await down.click();
  await expect(down).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("button", { name: "Move Review last week's action items down" })).toBeDisabled();
});
