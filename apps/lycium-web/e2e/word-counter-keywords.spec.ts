import { expect, test } from "@playwright/test";
import { openUtility } from "./fixtures/openUtility";

test("Word Counter keeps keyword groups consistent with total words", async ({ page }) => {
  await openUtility(page, "/Lycium/utilities/word-counter");
  const input = page.getByLabel("Text to count");
  const list = page.getByRole("heading", { name: "Keyword frequency" }).locator("..").getByRole("list");
  await input.fill("Don’t don't 'DON’T' co-op co-op Café Cafe\u0301 3.14 the");
  await expect(page.locator(".utility-word-counts > div").first().locator("strong")).toHaveText("9");
  await page.getByLabel("Exclude common words").check();
  const rows = list.getByRole("listitem");
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText("don't");
  await expect(rows.first().locator("strong")).toHaveText("3");
  await expect(rows.filter({ hasText: "co-op" }).locator("strong")).toHaveText("2");
  await expect(rows.filter({ hasText: "café" }).locator("strong")).toHaveText("2");
  await expect(rows.filter({ hasText: "3.14" }).locator("strong")).toHaveText("1");
});
