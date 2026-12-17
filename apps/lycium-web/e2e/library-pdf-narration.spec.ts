import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

test("PDF narration uses the current page text", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Run PDF narration once.");
  const fixture = await readFile(fileURLToPath(new URL("../../../scripts/library/fixtures/library-reader-fixture.pdf", import.meta.url)));
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    Object.defineProperty(window, "speechSynthesis", { value: {
      getVoices: () => [], addEventListener: () => {}, removeEventListener: () => {},
      speak: (utterance: { text: string }) => spoken.push(utterance.text),
      pause: () => {}, resume: () => {}, cancel: () => {},
    } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
      constructor(public text: string) {}
    } });
  });
  await page.route("**/library-data/manifest.json", async route => {
    const manifest = await (await route.fetch()).json();
    const book = manifest.publications.find((item: { id: string }) => item.id === "louis-general-chemistry-science-majors");
    const edition = manifest.editions.find((item: { id: string }) => item.id === book.editionIds[0]);
    edition.originalDocumentPath = "test-fixtures/narration.pdf";
    await route.fulfill({ json: manifest });
  });
  await page.route("**/library-data/test-fixtures/narration.pdf", route => route.fulfill({ contentType: "application/pdf", body: fixture }));
  await page.goto("/Lycium/library");
  await page.getByRole("button", { name: /Open details for General Chemistry/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Read in Lycium" }).click();
  await page.getByRole("button", { name: "Original PDF", exact: true }).click();
  await expect(page.getByText("Lycium Library PDF viewer fixture").first()).toBeVisible();
  await page.getByRole("button", { name: "Read aloud" }).click();
  await expect(page.getByText("PDF page 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play audio" }).click();
  await expect.poll(() => page.evaluate(() => CSS.highlights?.has("library-narration"))).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(" "))).toMatch(/Lycium Library P\s*D\s*F viewer fixture/);
  await page.getByRole("button", { name: "Stop audio" }).click();
  await expect.poll(() => page.evaluate(() => CSS.highlights?.has("library-narration"))).toBe(false);
  await page.getByRole("button", { name: "Next PDF page" }).click();
  await expect(page.getByText("PDF page 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Play audio" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken.join(" "))).toContain("Second page");
});
