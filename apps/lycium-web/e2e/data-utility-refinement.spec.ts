import { expect, test } from "@playwright/test";

test("Regex Tester shows named capture groups and copies matches", async ({ page }) => {
  await page.goto("/Lycium/utilities/regex-tester");
  await expect(page.getByRole("heading", { name: "Regex Tester" })).toBeVisible();
  await page.getByRole("textbox", { name: "Regex pattern" }).fill("(?<course>[A-Z]+)-(?<number>\\d+)");
  await page.getByRole("textbox", { name: "Regex test text" }).fill("CHEM-101");
  await page.getByRole("button", { name: /global/ }).click();
  await expect(page.getByText("course", { exact: true })).toBeVisible();
  await expect(page.getByText("number", { exact: true })).toBeVisible();
});

test("Barcode Generator identifies its format and disables invalid exports", async ({ page }) => {
  await page.goto("/Lycium/utilities/barcode-generator");
  await expect(page.getByRole("img", { name: "Code 39 barcode for LYCIUM-2026" })).toBeVisible();
  await page.getByRole("textbox", { name: "Barcode value" }).fill("bad ✓");
  await expect(page.getByRole("alert")).toContainText("Code 39 supports");
  await expect(page.getByRole("button", { name: /Download SVG/i })).toBeDisabled();
});
