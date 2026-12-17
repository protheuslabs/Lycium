import { expect, test } from "@playwright/test";

test("Cron Builder validates fields and shows upcoming local runs", async ({ page }) => {
  await page.goto("/Lycium/utilities/cron-builder");
  await expect(page.getByRole("heading", { name: "Cron Expression Builder" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Next scheduled runs" })).toBeVisible();
  await page.getByRole("textbox", { name: "Minute (0–59)" }).fill("60");
  await expect(page.getByText("Minute values must be from 0 to 59", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
});
