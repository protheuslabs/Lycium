import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

test("PDF reader retries a transient document failure", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run PDF recovery once.");
  const fixture = await readFile(fileURLToPath(new URL("../../../scripts/library/fixtures/library-reader-fixture.pdf", import.meta.url)));
  await page.route("**/library-data/manifest.json", async route => {
    const response = await route.fetch();
    const manifest = await response.json();
    const book = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === book.editionIds[0]);
    edition.originalDocumentPath = "test-fixtures/retry.pdf";
    await route.fulfill({ json: manifest });
  });
  let available = false;
  await page.route("**/library-data/test-fixtures/retry.pdf", route => available
    ? route.fulfill({ contentType: "application/pdf", body: fixture })
    : route.fulfill({ status: 503, body: "Temporarily unavailable" }));
  await page.goto("/Lycium/library");
  await page.getByRole("button", { name: /Open details for General Chemistry/ }).first().click();
  await page.getByRole("dialog", { name: "About General Chemistry" }).getByRole("button", { name: "Read in Lycium" }).click();
  await page.getByRole("button", { name: "Original PDF", exact: true }).click();
  const retry = page.getByRole("button", { name: "Retry PDF" });
  await expect(retry).toBeVisible();
  available = true;
  await retry.click();
  await expect(page.getByText("Lycium Library PDF viewer fixture").first()).toBeVisible();
});
