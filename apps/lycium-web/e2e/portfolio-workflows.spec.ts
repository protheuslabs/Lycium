import { expect, test } from "@playwright/test";
test("Boolean map selection updates switches and shows connected gates", async ({ page }) => {
  await page.goto("/Lycium/utilities/boolean-algebra");
  await expect(page.getByRole("img", { name: "Connected logic gate diagram" })).toBeVisible();
  await page.getByRole("button", { name: "Minterm 7, output 1" }).click();
  await expect(page.getByRole("button", { name: "A = 1" })).toBeVisible();
});
test("invoice resources persist locally", async ({ page }) => {
  await page.goto("/Lycium/utilities/invoice-studio");
  await page.getByText("Clients, templates and payment status").click();
  await page.getByRole("button", { name: "Assign next number" }).click();
  await expect(page.getByLabel("Invoice number")).toHaveValue("INV-0001");
  await page.getByLabel("Client name").fill("Example client");
  await page.getByRole("button", { name: "Save client" }).click();
  await page.reload();
  await page.getByText("Clients, templates and payment status").click();
  await expect(page.getByLabel("Use saved client").locator("option", { hasText: "Example client" })).toHaveCount(1);
});
test("floor plan shows area for connected walls", async ({ page }) => {
  await page.goto("/Lycium/utilities/floor-plan-designer");
  await expect(page.getByText("Connected wall · meters")).toBeVisible();
  await page.getByLabel("x1").fill("3");
  await page.getByLabel("x2").fill("3");
  await page.getByLabel("y2").fill("4.5");
  await page.getByRole("button", { name: "Add wall segment" }).click();
  await expect(page.getByText("2 enclosed room regions")).toBeVisible();
});
