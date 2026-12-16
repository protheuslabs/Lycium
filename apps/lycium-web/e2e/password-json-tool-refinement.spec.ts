import { expect, test } from "@playwright/test";

test("Password Generator lets users size and export a local secure batch", async ({ page }) => {
  await page.goto("/Lycium/utilities/password-generator", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Password Generator" })).toBeVisible();
  await page.getByRole("combobox", { name: "Batch size" }).selectOption("10");
  await page.getByRole("button", { name: "Generate 10" }).click();
  await expect(page.locator(".password-batch-results .utility-list-row")).toHaveCount(10);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .txt" }).click();
  const file = await (await download).path();
  expect(file).toBeTruthy();
});

test("JSON Studio searches the parsed tree and exposes escaped JSON Pointers", async ({ page }) => {
  await page.goto("/Lycium/utilities/json-studio", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "JSON Studio" })).toBeVisible();
  await expect(page.getByRole("region", { name: "JSON structure inspector" })).toBeVisible();
  await page.getByRole("textbox", { name: "JSON editor" }).fill('{"a/b":{"value":"matched"},"other":1}');
  await page.getByRole("searchbox", { name: "Search JSON structure" }).fill("matched");
  await expect(page.getByRole("list").getByRole("button")).toContainText("/a~1b/value");
  await expect(page.getByRole("list").getByRole("button")).toContainText("matched");
  await page.getByRole("searchbox", { name: "Search JSON structure" }).fill("absent");
  await expect(page.getByText("No matching values.")).toBeVisible();
});
