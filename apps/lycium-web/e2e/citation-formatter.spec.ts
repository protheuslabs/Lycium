import { expect, test } from "@playwright/test";

test("Citation Formatter selects books, journal articles, and websites through the shared CSL engine", async ({ page }) => {
  await page.goto("/Lycium/utilities/citation-formatter");
  const formatter = page.locator(".citation-formatter");
  await expect(formatter.locator(".utility-chem-result")).toContainText("Lovelace, A.");
  await formatter.getByLabel("Source type").selectOption("article-journal");
  await formatter.getByLabel("Journal or periodical").fill("Journal of Test Studies");
  await formatter.getByLabel("Volume").fill("12");
  await formatter.getByLabel("Issue").fill("3");
  await formatter.getByLabel("Pages").fill("41-50");
  await formatter.getByLabel("DOI (optional)").fill("10.1000/example");
  await formatter.getByLabel("Citation style").selectOption("Chicago");
  await expect(formatter.locator(".utility-chem-result")).toContainText("Journal of Test Studies");
  await expect(formatter.locator(".utility-chem-result")).toContainText("12");
  await formatter.getByLabel("Source type").selectOption("webpage");
  await formatter.getByLabel("Website name").fill("Lycium Learning");
  await formatter.getByLabel("URL (optional)").fill("https://example.org/learning");
  await formatter.getByLabel("Citation style").selectOption("MLA");
  await expect(formatter.locator(".utility-chem-result")).toContainText("Lycium Learning");
  await expect(formatter).toContainText("CC BY-SA 3.0");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => formatter.evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
});
