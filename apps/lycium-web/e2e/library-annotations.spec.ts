import { expect, test } from "@playwright/test";

test("Library annotations are searchable and filterable across editions", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("lycium-library-annotations:v1:example:edition", JSON.stringify([
      { id: "a", publicationId: "example", editionId: "edition", sectionId: "__original_pdf__", pageNumber: 4, quote: "Atomic structure", note: "Review this", color: "yellow", createdAt: "2026-01-02T00:00:00Z" },
      { id: "b", publicationId: "example", editionId: "edition", sectionId: "section", quote: "Reaction rates", note: "", color: "blue", createdAt: "2026-01-01T00:00:00Z" },
    ]));
  });
  await page.goto("/Lycium/library/annotations");
  await expect(page.getByText("Atomic structure")).toBeVisible();
  await page.getByLabel("Highlight color").selectOption("blue");
  await expect(page.getByText("Reaction rates")).toBeVisible();
  await expect(page.getByText("Atomic structure")).toHaveCount(0);
  await page.getByLabel("Highlight color").selectOption("all");
  await page.getByLabel("Search annotations").fill("Review this");
  await expect(page.getByText("Atomic structure")).toBeVisible();
  await expect(page.getByRole("link", { name: /Review this/ })).toHaveAttribute("href", /page=4.*mode=original/);
});
