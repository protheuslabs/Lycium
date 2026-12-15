import { expect, test } from "@playwright/test";

test("Batch Renamer previews and downloads a renamed archive", async ({ page }) => {
  await page.goto("/Lycium/utilities/batch-renamer");
  await expect(page.getByRole("heading", { name: "Batch File Renamer" })).toBeVisible();
  await page.getByLabel("Select files to rename").setInputFiles([{ name: "notes one.txt", mimeType: "text/plain", buffer: Buffer.from("one") }, { name: "notes two.txt", mimeType: "text/plain", buffer: Buffer.from("two") }]);
  await expect(page.getByText("2 files selected")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download renamed ZIP" }).click();
  expect((await download).suggestedFilename()).toBe("renamed-files.zip");
});

test("JSON Schema Validator reports nested paths and unsupported keyword warnings", async ({ page }) => {
  await page.goto("/Lycium/utilities/json-schema");
  await expect(page.getByRole("heading", { name: /JSON Schema/i })).toBeVisible();
  await page.getByRole("textbox", { name: "JSON Schema" }).fill('{"type":"object","properties":{"name":{"type":"string","minLength":4}},"$ref":"#/other"}');
  await page.getByRole("textbox", { name: "JSON Data" }).fill('{"name":"Al"}');
  await expect(page.getByText("$.name", { exact: true })).toBeVisible();
  await expect(page.getByText(/not evaluated/)).toBeVisible();
});
