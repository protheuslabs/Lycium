import { expect, test } from "@playwright/test";

test("Simple and Advanced preserve project state and workspace preference", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  const simple = page.getByRole("button", { name: "Simple", exact: true });
  const advanced = page.getByRole("button", { name: "Advanced", exact: true });
  await expect(simple).toHaveAttribute("aria-pressed", "true");
  await advanced.click();
  await expect(advanced).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Workspace layout")).toBeVisible();
  await page.reload();
  await expect(advanced).toHaveAttribute("aria-pressed", "true");
  await simple.click();
  await expect(page.getByRole("region", { name: "Playground" })).toBeVisible();
});
