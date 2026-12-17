import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page, isMobile }) => {
  await page.addInitScript(theme => localStorage.setItem("lycium-theme-mode", theme), isMobile ? "dark" : "light");
});

test("bounded inputs, true ties, and an empty matrix are not misleading", async ({ page }) => {
  await page.goto("/Lycium/utilities/decision-matrix");
  const weight = page.getByRole("spinbutton", { name: "Weight for Cost" });
  await weight.fill("99");
  await expect(weight).toHaveValue("10");
  const score = page.getByRole("spinbutton", { name: "Option A Cost" });
  await score.fill("40");
  await expect(score).toHaveValue("10");
  await score.fill("6");
  await page.getByRole("spinbutton", { name: "Option A Quality" }).fill("9");
  await page.getByRole("spinbutton", { name: "Option A Speed" }).fill("8");
  await expect(page.locator(".decision-leader-summary")).toContainText("Tied for highest score");
  await expect(page.locator(".decision-leader-summary")).toContainText("Option A, Option B");
  const tableBounds = await page.getByRole("region", { name: "Decision score table" }).boundingBox();
  expect(tableBounds).not.toBeNull();
  expect(tableBounds!.x + tableBounds!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  for (const name of ["Cost", "Quality", "Speed"]) {
    await page.getByRole("button", { name: `Remove ${name}` }).click();
  }
  await expect(page.getByText("Add a criterion to compare the options.")).toBeVisible();
  await expect(page.getByText(/Top choice:/i)).toHaveCount(0);
});
