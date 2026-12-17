import { expect, test } from "@playwright/test";

test("Text Diff offers line numbers and a copyable change report", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/Lycium/utilities/text-diff");
  await expect(page.getByRole("heading", { name: "Text Diff Checker" })).toBeVisible();
  await page.getByRole("button", { name: "Copy diff report" }).click();
  await expect(page.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect(page.locator(".text-diff-row.is-added").first()).toBeVisible();
});

test("Text Tools outputs natural sort and line cleanup without overwriting input", async ({ page }) => {
  await page.goto("/Lycium/utilities/text-tools");
  await expect(page.getByRole("heading", { name: /Text Case/i })).toBeVisible();
  const input = page.getByRole("textbox", { name: "Text transform input" });
  await input.fill("item 10\nitem 2\n\nitem 1");
  await page.getByRole("button", { name: "Natural sort" }).click();
  await expect(page.getByRole("textbox", { name: "Transformed text" })).toHaveValue("\nitem 1\nitem 2\nitem 10");
  await expect(input).toHaveValue("item 10\nitem 2\n\nitem 1");
});
