import { expect, test } from "@playwright/test";

test("JSON Studio finds values beyond the initial inspector limit", async ({ page }) => {
  await page.goto("/Lycium/utilities/json-studio");
  const document = Array.from({ length: 500 }, (_, index) => ({ name: `item-${index}` }));
  await page.getByRole("textbox", { name: "JSON editor" }).fill(JSON.stringify(document));
  await expect(page.getByText("300 shown (limit)")).toBeVisible();
  await page.getByRole("searchbox", { name: "Search JSON structure" }).fill("item-499");
  const result = page.getByRole("button", { name: "Copy JSON Pointer for /499/name" });
  await expect(result).toBeVisible();
  await expect(result).toContainText('"item-499"');
  await expect(result).toContainText("string");
  await expect(result).toContainText("/499/name");
});
