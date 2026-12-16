import { expect, test } from "@playwright/test";

test("Password Generator lets users size and export a local secure batch", async ({ page }) => {
  await page.goto("/Lycium/utilities/password-generator", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Password Generator" })).toBeVisible();
  await expect(page.getByRole("status")).not.toHaveText("");
  await page.getByRole("button", { name: "Passphrase" }).click();
  await expect(page.getByRole("button", { name: "Passphrase" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Password", exact: true }).click();
  await expect(page.getByRole("button", { name: "Password", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("combobox", { name: "Batch size" }).selectOption("10");
  await expect(page.getByRole("button", { name: "Generate 10" })).toBeVisible();
  await page.getByRole("button", { name: "Generate 10" }).click();
  await expect(page.locator(".password-batch-results .utility-list-row")).toHaveCount(10);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .txt" }).click();
  const file = await (await download).path();
  expect(file).toBeTruthy();
});

test("JSON Studio searches the parsed tree and exposes escaped JSON Pointers", async ({ page }) => {
  await page.goto("/Lycium/utilities/json-studio", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "JSON Studio" })).toBeVisible();
  await expect(page.getByRole("region", { name: "JSON structure inspector" })).toBeVisible();
  await page.getByRole("button", { name: "Minify", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "JSON editor" });
  await expect(editor).toHaveValue('{"app":"Lycium","studio":"JSON Studio","features":["format","minify","validate"],"localOnly":true}');
  await editor.fill('{"a/b":{"value":"matched"},"other":1}');
  await page.getByRole("searchbox", { name: "Search JSON structure" }).fill("matched");
  await expect(page.locator(".json-studio-tree").getByRole("listitem")).toHaveCount(1);
  await expect(page.getByText("/a~1b/value", { exact: true })).toBeVisible();
  await expect(page.locator(".json-studio-tree")).toContainText("matched");
  await page.getByRole("searchbox", { name: "Search JSON structure" }).fill("absent");
  await expect(page.getByText("No matching values.")).toBeVisible();
});
